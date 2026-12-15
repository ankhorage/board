import { type AppManifest, parseAppManifest } from '@ankhorage/contracts';
import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import { RECOGNITION_MANIFEST_SCAFFOLD } from '../../constants/recognitionBoarding.js';
import type { RecognitionBoardingResult } from '../../types/recognitionBoarding.js';

import { collectRecognitionDiagnostics } from './collectRecognitionDiagnostics.js';
import { createRecognitionBindings } from './createRecognitionBindings.js';
import { createRecognitionMedia } from './createRecognitionMedia.js';
import { createRecognitionNavigator } from './createRecognitionNavigator.js';
import { createRecognitionProvenance } from './createRecognitionProvenance.js';
import { createRecognitionScreens } from './createRecognitionScreens.js';
import { parseWebsiteRecognitionDocument } from './parseWebsiteRecognitionDocument.js';
import { validateRecognitionComponents } from './validateRecognitionComponents.js';

/*** Derives a stable app slug from the source host name. */
function createSlug(host: string): string {
  return (
    host
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, '-')
      .replaceAll(/^-+|-+$/gu, '') || 'site'
  );
}

/*** Boards a pre-recognized website document into a reviewable `AppManifest` draft with explicit diagnostics. */
export function boardWebsiteRecognition(input: unknown): RecognitionBoardingResult {
  const parsed = parseWebsiteRecognitionDocument(input);
  if (!parsed.ok) {
    return {
      diagnostics: [{ code: 'recognition-invalid', message: parsed.message, severity: 'error' }],
      ...parsed,
    };
  }

  const { document } = parsed;
  const host = URL.canParse(document.site.url) ? new URL(document.site.url).host : document.site.id;
  const media = createRecognitionMedia(document);
  const screens = createRecognitionScreens(document.pages);
  const manifest = createRecognitionManifest(document, host, media.media, screens);

  const validated = parseAppManifest(manifest);
  if (!validated.ok) {
    return createManifestFailure(validated.message);
  }

  return {
    ok: true,
    plan: {
      diagnostics: [
        ...validateRecognitionComponents(screens),
        ...collectRecognitionDiagnostics(document),
        ...media.diagnostics,
      ],
      kind: 'recognition-boarding-plan',
      manifest: validated.manifest,
      provenance: createRecognitionProvenance(document),
      version: 1,
    },
  };
}

/*** Creates the complete manifest draft from the recognized source and canonical component mappings. */
function createRecognitionManifest(
  document: WebsiteRecognitionDocument,
  host: string,
  media: AppManifest['media'],
  screens: AppManifest['screens'],
): AppManifest {
  const { theme } = RECOGNITION_MANIFEST_SCAFFOLD;
  return {
    metadata: {
      category: RECOGNITION_MANIFEST_SCAFFOLD.category,
      name: host,
      slug: createSlug(host),
      themeId: theme.id,
      version: RECOGNITION_MANIFEST_SCAFFOLD.version,
    },
    themes: { [theme.id]: theme },
    activeThemeId: theme.id,
    infra: RECOGNITION_MANIFEST_SCAFFOLD.infra,
    ...(media === undefined ? {} : { media }),
    dataBindings: createRecognitionBindings(document),
    navigator: createRecognitionNavigator(document),
    requires: {
      capabilities: [
        {
          capability: 'navigator.navigate',
          provider: { packageName: '@ankhorage/navigator' },
        },
      ],
    },
    screens,
    settings: RECOGNITION_MANIFEST_SCAFFOLD.settings,
  };
}

/*** Converts a contracts-level manifest parse failure into controlled boarding diagnostics. */
function createManifestFailure(message: string): RecognitionBoardingResult {
  return {
    diagnostics: [
      {
        code: 'manifest-invalid',
        message: `Generated manifest is invalid: ${message}`,
        severity: 'error',
      },
    ],
    message: `Generated manifest is invalid: ${message}`,
    ok: false,
  };
}
