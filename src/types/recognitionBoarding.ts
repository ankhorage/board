import type { AppManifest } from '@ankhorage/contracts';
import type {
  WebsiteDesignToken,
  WebsiteRecognizedMedia,
  WebsiteResponsiveVariant,
  WebsiteSite,
  WebsiteSource,
} from '@ankhorage/contracts/website';

/*** One actionable finding about content that could not be mapped faithfully. */
export interface RecognitionBoardingDiagnostic {
  readonly code: string;
  readonly message: string;
  readonly severity: 'error' | 'info' | 'warning';
  readonly nodeId?: string;
  readonly pageId?: string;
  readonly sourceRefs?: readonly string[];
}

/*** Round-trip identity of one mapped UiNode back to its recognition and source evidence. */
export interface RecognitionBoardingNodeProvenance {
  readonly componentType: string;
  readonly confidence: number;
  readonly nodeId: string;
  readonly responsive: readonly WebsiteResponsiveVariant[];
  readonly sourceRefs: readonly string[];
  readonly status: 'recognized' | 'unresolved';
}

/*** Round-trip identity of one mapped screen. */
export interface RecognitionBoardingScreenProvenance {
  readonly nodes: readonly RecognitionBoardingNodeProvenance[];
  readonly pageId: string;
  readonly path: string;
  readonly screenId: string;
  readonly url: string;
}

/*** Recognition evidence retained for debugging because AppManifest has no slot for it. */
export interface RecognitionBoardingProvenance {
  readonly designTokens: readonly WebsiteDesignToken[];
  readonly documentId: string;
  readonly media: readonly WebsiteRecognizedMedia[];
  readonly observedDocumentId: string;
  readonly recognizedAt: string;
  readonly screens: readonly RecognitionBoardingScreenProvenance[];
  readonly site: WebsiteSite;
  readonly source: WebsiteSource;
}

/*** Reviewable app draft produced from a pre-recognized website document. */
export interface RecognitionBoardingPlan {
  readonly diagnostics: readonly RecognitionBoardingDiagnostic[];
  readonly kind: 'recognition-boarding-plan';
  readonly manifest: AppManifest;
  readonly provenance: RecognitionBoardingProvenance;
  readonly version: 1;
}

/*** Outcome of boarding unvalidated recognition input. */
export type RecognitionBoardingResult =
  | {
      readonly diagnostics: readonly RecognitionBoardingDiagnostic[];
      readonly message: string;
      readonly ok: false;
    }
  | { readonly ok: true; readonly plan: RecognitionBoardingPlan };
