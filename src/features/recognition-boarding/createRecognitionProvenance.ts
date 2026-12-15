import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import type { RecognitionBoardingProvenance } from '../../types/recognitionBoarding.js';

/*** Retains source identity, confidence, responsive variants, tokens and media so a draft can be traced back. */
export function createRecognitionProvenance(
  document: WebsiteRecognitionDocument,
): RecognitionBoardingProvenance {
  return {
    designTokens: document.designTokens,
    documentId: document.documentId,
    media: document.media,
    observedDocumentId: document.observedDocumentId,
    recognizedAt: document.recognizedAt,
    screens: document.pages.map((page) => ({
      nodes: page.nodes.map((node) => ({
        componentType: node.componentType,
        confidence: node.confidence,
        nodeId: node.id,
        responsive: node.responsive,
        sourceRefs: node.sourceRefs,
        status: node.status,
      })),
      pageId: page.id,
      path: page.path,
      screenId: page.id,
      url: page.url,
    })),
    site: document.site,
    source: document.source,
  };
}
