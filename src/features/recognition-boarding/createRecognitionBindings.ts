import type { AppManifest, UiNode } from '@ankhorage/contracts';
import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import { normalizeRecognitionUrl } from './normalizeRecognitionUrl.js';

/*** Connects same-site ZORA Link presses to the released Navigator action capability. */
export function createRecognitionBindings(
  document: WebsiteRecognitionDocument,
): NonNullable<AppManifest['dataBindings']> {
  const pagesByUrl = new Map(
    document.pages.map((page) => [normalizeRecognitionUrl(page.url), page] as const),
  );
  const siteOrigin = new URL(document.site.url).origin;

  return Object.fromEntries(
    document.pages.flatMap((page) =>
      collectLinks(page.root).flatMap((node) => {
        const href = node.props?.href;
        if (node.type !== 'Link' || typeof href !== 'string' || !URL.canParse(href, page.url)) {
          return [];
        }

        const target = new URL(href, page.url);
        const targetPage =
          target.origin === siteOrigin
            ? pagesByUrl.get(normalizeRecognitionUrl(target.toString()))
            : undefined;
        if (targetPage === undefined) {
          return [];
        }

        return [
          [
            node.id,
            {
              componentId: node.id,
              componentType: 'Link',
              events: {
                press: [
                  {
                    target: {
                      capability: 'navigator.navigate',
                      input: { route: { kind: 'literal', value: targetPage.id } },
                    },
                  },
                ],
              },
            },
          ],
        ] as const;
      }),
    ),
  );
}

/*** Collects every UiNode in document order without changing the recognized tree. */
function collectLinks(node: UiNode): readonly UiNode[] {
  return [node, ...(node.children ?? []).flatMap(collectLinks)];
}
