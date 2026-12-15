import type { UiNode } from '@ankhorage/contracts';
import type {
  WebsitePageRecognition,
  WebsiteRecognitionDocument,
  WebsiteRecognizedNode,
} from '@ankhorage/contracts/website';

import { RECOGNITION_UNBOUND_INTERACTION_TYPES } from '../../constants/recognitionBoarding.js';
import type { RecognitionBoardingDiagnostic } from '../../types/recognitionBoarding.js';

import { normalizeRecognitionUrl } from './normalizeRecognitionUrl.js';

/*** Flattens a UiNode tree in document order. */
function flattenTree(node: UiNode): readonly UiNode[] {
  return [node, ...(node.children ?? []).flatMap(flattenTree)];
}

/*** Reports a source node the recognizer could not map, so it never disappears silently. */
function diagnoseUnresolved(
  page: WebsitePageRecognition,
  node: WebsiteRecognizedNode,
): readonly RecognitionBoardingDiagnostic[] {
  if (node.status !== 'unresolved' && node.unresolved === null) {
    return [];
  }

  return [
    {
      code: 'node-unresolved',
      message: node.unresolved?.reason ?? 'The recognition marked this node unresolved.',
      nodeId: node.id,
      pageId: page.id,
      severity: 'error',
      sourceRefs: node.unresolved?.sourceRefs ?? node.sourceRefs,
    },
  ];
}

/*** Reports behavior the draft cannot represent: substituted components, viewport variants and unbound interactions. */
function diagnoseRepresentation(
  page: WebsitePageRecognition,
  node: WebsiteRecognizedNode,
  uiType: string,
): readonly RecognitionBoardingDiagnostic[] {
  const base = { nodeId: node.id, pageId: page.id, sourceRefs: node.sourceRefs } as const;

  return [
    ...(uiType === node.componentType
      ? []
      : [
          {
            ...base,
            code: 'component-substituted',
            message: `Recognized as ${node.componentType} but represented as ${uiType} in the screen tree.`,
            severity: 'warning' as const,
          },
        ]),
    ...(node.responsive.length === 0
      ? []
      : [
          {
            ...base,
            code: 'responsive-variants-unmapped',
            message: `Viewport-specific props (${node.responsive
              .map((variant) => variant.viewportId)
              .join(', ')}) have no UiNode slot; they are retained in provenance only.`,
            severity: 'warning' as const,
          },
        ]),
    ...(RECOGNITION_UNBOUND_INTERACTION_TYPES.has(node.componentType)
      ? [
          {
            ...base,
            code: 'interaction-unbound',
            message: `${node.componentType} has no handler or backend binding in the draft; it will not perform its source behavior.`,
            severity: 'warning' as const,
          },
        ]
      : []),
  ];
}

/*** Reports a same-site link whose target page was not recognized. */
function diagnoseLink(
  page: WebsitePageRecognition,
  node: UiNode,
  siteOrigin: string,
  knownUrls: ReadonlySet<string>,
): readonly RecognitionBoardingDiagnostic[] {
  const href: unknown = node.type === 'Link' ? node.props?.href : undefined;
  if (typeof href !== 'string' || !URL.canParse(href, page.url)) {
    return [];
  }

  const target = new URL(href, page.url);
  if (target.origin !== siteOrigin || knownUrls.has(normalizeRecognitionUrl(target.toString()))) {
    return [];
  }

  return [
    {
      code: 'link-target-unresolved',
      message: `Link target ${target.pathname} is on the source site but no recognized page serves it.`,
      nodeId: node.id,
      pageId: page.id,
      severity: 'warning',
    },
  ];
}

/*** Reports every page-level finding: incompleteness, per-node mapping gaps and unknown tree nodes. */
function diagnosePage(
  page: WebsitePageRecognition,
  siteOrigin: string,
  knownUrls: ReadonlySet<string>,
): readonly RecognitionBoardingDiagnostic[] {
  const tree = flattenTree(page.root);
  const typesById = new Map(tree.map((node) => [node.id, node.type] as const));
  const metadataIds = new Set(page.nodes.map((node) => node.id));
  const incomplete =
    page.nodes.length === 0 ||
    ((page.root.children?.length ?? 0) === 0 && page.root.props === undefined);

  return [
    ...(incomplete
      ? [
          {
            code: 'page-incomplete',
            message: 'Recognized page has no content nodes; no screen content was fabricated.',
            pageId: page.id,
            severity: 'error' as const,
          },
        ]
      : []),
    ...page.nodes.flatMap((node) => [
      ...diagnoseUnresolved(page, node),
      ...diagnoseRepresentation(page, node, typesById.get(node.id) ?? node.componentType),
    ]),
    ...tree
      .filter((node) => !metadataIds.has(node.id))
      .map((node) => ({
        code: 'node-metadata-missing',
        message: 'Screen node has no recognition metadata; its provenance cannot be traced.',
        nodeId: node.id,
        pageId: page.id,
        severity: 'warning' as const,
      })),
    ...tree.flatMap((node) => diagnoseLink(page, node, siteOrigin, knownUrls)),
  ];
}

/*** Reports document-level content that has no AppManifest destination. */
function diagnoseDocument(
  document: WebsiteRecognitionDocument,
  siteOrigin: string,
  knownUrls: ReadonlySet<string>,
): readonly RecognitionBoardingDiagnostic[] {
  const unmatched = document.navigation.filter(
    (item) =>
      URL.canParse(item.url) &&
      new URL(item.url).origin === siteOrigin &&
      !knownUrls.has(normalizeRecognitionUrl(item.url)),
  );

  return [
    ...unmatched.map((item) => ({
      code: 'navigation-target-unresolved',
      message: `Navigation item "${item.label}" targets ${item.url}, which no recognized page serves.`,
      severity: 'warning' as const,
      sourceRefs: [item.sourceRef],
    })),
    ...(document.designTokens.length === 0
      ? []
      : [
          {
            code: 'design-tokens-unmapped',
            message: `${document.designTokens.length} design tokens are retained in provenance and not applied to the app theme.`,
            severity: 'info' as const,
          },
        ]),
    ...(document.siteChrome === undefined
      ? []
      : [
          {
            code: 'site-chrome-unmapped',
            message: 'Site chrome candidates are evidence only and were not turned into screens.',
            severity: 'info' as const,
          },
        ]),
  ];
}

/*** Collects deterministic, document-ordered diagnostics for everything the draft could not represent. */
export function collectRecognitionDiagnostics(
  document: WebsiteRecognitionDocument,
): readonly RecognitionBoardingDiagnostic[] {
  const siteOrigin = URL.canParse(document.site.url) ? new URL(document.site.url).origin : '';
  const knownUrls = new Set(document.pages.map((page) => normalizeRecognitionUrl(page.url)));

  return [
    ...document.pages.flatMap((page) => diagnosePage(page, siteOrigin, knownUrls)),
    ...diagnoseDocument(document, siteOrigin, knownUrls),
  ];
}
