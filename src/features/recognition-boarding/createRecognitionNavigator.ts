import type { AppNavigatorManifest, RouteDefinition } from '@ankhorage/contracts/navigator';
import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import { normalizeRecognitionUrl } from './normalizeRecognitionUrl.js';

/*** Builds one stack route per recognized page, labelled by the observed navigation entry that targets it. */
export function createRecognitionNavigator(
  document: WebsiteRecognitionDocument,
): AppNavigatorManifest {
  const labels = new Map(
    document.navigation.map((item) => [normalizeRecognitionUrl(item.url), item.label] as const),
  );
  const routes: readonly RouteDefinition[] = document.pages.map((page) => {
    const label = labels.get(normalizeRecognitionUrl(page.url));
    return {
      name: page.id,
      path: page.path,
      screenId: page.id,
      ...(label === undefined ? {} : { label }),
    };
  });
  const siteUrl = normalizeRecognitionUrl(document.site.url);
  const initialPage =
    document.pages.find((page) => normalizeRecognitionUrl(page.url) === siteUrl) ??
    document.pages[0];

  return {
    type: 'stack',
    ...(initialPage === undefined ? {} : { initialRouteName: initialPage.id }),
    routes: [...routes],
  };
}
