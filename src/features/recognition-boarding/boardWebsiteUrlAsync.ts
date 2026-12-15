import { recognizeWebsiteDocument } from '@ankhorage/rules-design';
import { createWebsiteCrawler } from '@ankhorage/scraper';

import type { RecognitionBoardingResult } from '../../types/recognitionBoarding.js';

import { boardWebsiteRecognition } from './boardWebsiteRecognition.js';

/*** Crawls a public URL, recognizes it through Rules Design and boards only the resulting document. */
export async function boardWebsiteUrlAsync(url: string): Promise<RecognitionBoardingResult> {
  try {
    const crawler = createWebsiteCrawler();
    const crawl = await crawler.crawlWebsiteAsync({ url });
    return boardWebsiteRecognition(recognizeWebsiteDocument(crawl.document));
  } catch (error) {
    return {
      diagnostics: [
        {
          code: 'website-recognition-unavailable',
          message: toDiagnosticMessage(error),
          severity: 'error',
        },
      ],
      message: 'Could not crawl and recognize the requested website URL.',
      ok: false,
    };
  }
}

/*** Produces a non-sensitive diagnostic from an unavailable crawler or recognition pipeline. */
function toDiagnosticMessage(error: unknown): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : 'The released scraper or recognition pipeline was unavailable.';
}
