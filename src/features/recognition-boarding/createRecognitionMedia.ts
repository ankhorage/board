import type { MediaAsset, MediaManifest } from '@ankhorage/contracts';
import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import { RECOGNITION_MEDIA_ASSET_KINDS } from '../../constants/recognitionBoarding.js';
import type { RecognitionBoardingDiagnostic } from '../../types/recognitionBoarding.js';

interface RecognitionMediaResult {
  readonly diagnostics: readonly RecognitionBoardingDiagnostic[];
  readonly media: MediaManifest | undefined;
}

/*** Narrows a retained `media` prop entry to its url and kind. */
function isObservedMedia(value: unknown): value is { readonly kind: string; readonly url: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'url' in value &&
    typeof value.url === 'string' &&
    'kind' in value &&
    typeof value.kind === 'string'
  );
}

/*** Collects the observed media kind for each URL from the `media` props the recognition retained on its nodes. */
function collectObservedMediaKinds(
  document: WebsiteRecognitionDocument,
): ReadonlyMap<string, string> {
  const values: readonly unknown[] = document.pages.flatMap((page) =>
    page.nodes.flatMap((node) =>
      node.props.filter((prop) => prop.name === 'media').map((prop) => prop.value),
    ),
  );

  return new Map(
    values
      .flatMap((value): readonly unknown[] => (Array.isArray(value) ? value : []))
      .filter(isObservedMedia)
      .map((entry) => [entry.url, entry.kind] as const),
  );
}

/*** Maps one recognized media entry to an asset, or explains why it stays only in the node props. */
function mapMedia(
  entry: WebsiteRecognitionDocument['media'][number],
  kinds: ReadonlyMap<string, string>,
): MediaAsset | RecognitionBoardingDiagnostic | null {
  if (entry.asset === null) {
    return null;
  }

  const kind = RECOGNITION_MEDIA_ASSET_KINDS[kinds.get(entry.originalUrl) ?? ''];
  const isRemote = /^https?:\/\//iu.test(entry.originalUrl);
  if (kind === undefined || !isRemote) {
    return {
      code: 'media-asset-unmapped',
      message: `Media ${entry.id} cannot become a manifest media asset (${
        isRemote ? 'unsupported or unobserved media kind' : 'non-http(s) source'
      }); it remains referenced only by its UiNode props.`,
      severity: 'warning',
      sourceRefs: entry.sourceRefs,
    };
  }

  return {
    id: entry.asset.mediaId,
    kind,
    name: entry.id,
    source: { kind: 'url', url: entry.originalUrl },
  };
}

/*** Builds the app media pool from recognized media that already carry an app asset reference. */
export function createRecognitionMedia(
  document: WebsiteRecognitionDocument,
): RecognitionMediaResult {
  const kinds = collectObservedMediaKinds(document);
  const mapped = document.media.map((entry) => mapMedia(entry, kinds));
  const assets = mapped.filter((item): item is MediaAsset => item !== null && 'source' in item);
  const diagnostics = mapped.filter(
    (item): item is RecognitionBoardingDiagnostic => item !== null && 'code' in item,
  );

  return {
    diagnostics,
    media:
      assets.length === 0
        ? undefined
        : { assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])) },
  };
}
