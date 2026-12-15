import type { AppManifest, ScreenSpec } from '@ankhorage/contracts';
import type { WebsitePageRecognition } from '@ankhorage/contracts/website';

/*** Derives a readable screen name from the last path segment of a page. */
function createScreenName(page: WebsitePageRecognition): string {
  const segment = page.path
    .split('/')
    .filter((part) => part.length > 0)
    .at(-1);
  if (segment === undefined) {
    return 'Home';
  }

  const words = decodeURIComponent(segment).replaceAll(/[-_]+/gu, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/*** Maps every recognized page to a `ScreenSpec` that keeps the page id and the recognized UiNode tree untouched. */
export function createRecognitionScreens(
  pages: readonly WebsitePageRecognition[],
): AppManifest['screens'] {
  const screens: readonly ScreenSpec[] = pages.map((page) => ({
    id: page.id,
    name: createScreenName(page),
    root: page.root,
  }));

  return Object.fromEntries(screens.map((screen) => [screen.id, screen]));
}
