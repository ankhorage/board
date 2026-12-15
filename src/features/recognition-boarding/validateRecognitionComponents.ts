import type { AppManifest, UiNode } from '@ankhorage/contracts';
import { ZORA_COMPONENT_META } from '@ankhorage/zora/metadata';

import type { RecognitionBoardingDiagnostic } from '../../types/recognitionBoarding.js';

/*** Validates recognized screen trees against the released ZORA component metadata. */
export function validateRecognitionComponents(
  screens: AppManifest['screens'],
): readonly RecognitionBoardingDiagnostic[] {
  return Object.values(screens).flatMap((screen) =>
    validateNode(screen.id, screen.root, undefined).map((diagnostic) => ({
      ...diagnostic,
      pageId: screen.id,
    })),
  );
}

/*** Validates one node, its declared props and its placement beneath the parent component. */
function validateNode(
  pageId: string,
  node: UiNode,
  parent: UiNode | undefined,
): readonly RecognitionBoardingDiagnostic[] {
  const metadata = Object.values(ZORA_COMPONENT_META).find(
    (candidate) => candidate.name === node.type,
  );
  if (metadata === undefined) {
    return [unsupportedComponentDiagnostic(pageId, node)];
  }

  const parentMetadata =
    parent === undefined
      ? undefined
      : Object.values(ZORA_COMPONENT_META).find((candidate) => candidate.name === parent.type);
  return [
    ...componentMetadataDiagnostics(pageId, node, metadata.directManifestNode),
    ...componentPropDiagnostics(pageId, node, metadata.props),
    ...componentPlacementDiagnostics(pageId, node, parent, parentMetadata?.allowedChildren),
    ...(node.children ?? []).flatMap((child) => validateNode(pageId, child, node)),
  ];
}

/*** Reports a node absent from the released ZORA registry. */
function unsupportedComponentDiagnostic(
  pageId: string,
  node: UiNode,
): RecognitionBoardingDiagnostic {
  return {
    code: 'component-unsupported',
    message: `ZORA has no published metadata for component ${node.type}.`,
    nodeId: node.id,
    pageId,
    severity: 'error',
  };
}

/*** Reports direct-manifest eligibility. */
function componentMetadataDiagnostics(
  pageId: string,
  node: UiNode,
  direct: boolean,
): readonly RecognitionBoardingDiagnostic[] {
  return direct
    ? []
    : [
        {
          code: 'component-not-manifest-node',
          message: `ZORA component ${node.type} is not a direct manifest node.`,
          nodeId: node.id,
          pageId,
          severity: 'error',
        },
      ];
}

/*** Reports props absent from the published component contract. */
function componentPropDiagnostics(
  pageId: string,
  node: UiNode,
  props: Readonly<Record<string, unknown>>,
): readonly RecognitionBoardingDiagnostic[] {
  return Object.keys(node.props ?? {}).flatMap((prop) =>
    !Object.entries(props).some(([name]) => name === prop)
      ? [
          {
            code: 'component-prop-unsupported',
            message: `ZORA component ${node.type} has no published prop ${prop}.`,
            nodeId: node.id,
            pageId,
            severity: 'error' as const,
          },
        ]
      : [],
  );
}

/*** Reports an invalid parent-child combination. */
function componentPlacementDiagnostics(
  pageId: string,
  node: UiNode,
  parent: UiNode | undefined,
  allowedChildren: readonly string[] | undefined,
): readonly RecognitionBoardingDiagnostic[] {
  return allowedChildren === undefined || allowedChildren.includes(node.type)
    ? []
    : [
        {
          code: 'component-child-unsupported',
          message: `ZORA component ${parent?.type} does not allow ${node.type} as a child.`,
          nodeId: node.id,
          pageId,
          severity: 'error',
        },
      ];
}
