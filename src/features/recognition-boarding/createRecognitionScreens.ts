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

  const words = decodeRecognitionSegment(segment).replaceAll(/[-_]+/gu, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/*** Decodes a route segment when it is valid URI syntax, retaining malformed source text verbatim. */
function decodeRecognitionSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/*** Maps every recognized page to a `ScreenSpec` with stable ids and canonical ZORA prop names. */
export function createRecognitionScreens(
  pages: readonly WebsitePageRecognition[],
): AppManifest['screens'] {
  const screens: readonly ScreenSpec[] = pages.map((page) => ({
    id: page.id,
    name: createScreenName(page),
    root: mapRecognitionNode(page.root),
  }));

  return Object.fromEntries(screens.map((screen) => [screen.id, screen]));
}

/*** Normalizes the released recognition aliases to the corresponding published ZORA prop names. */
function mapRecognitionNode(node: ScreenSpec['root']): ScreenSpec['root'] {
  const props = node.props === undefined ? undefined : mapRecognitionProps(node.type, node.props);

  return {
    ...node,
    ...(props === undefined ? {} : { props }),
    ...(node.children === undefined
      ? {}
      : { children: node.children.map((child) => mapRecognitionNode(child)) }),
  };
}

/*** Maps only recognition aliases whose ZORA equivalents are explicitly published. */
function mapRecognitionProps(
  type: string,
  props: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const aliases: Readonly<Record<string, string>> =
    type === 'Grid'
      ? { columns: 'cols' }
      : type === 'Image'
        ? { src: 'source' }
        : type === 'Button'
          ? { label: 'children' }
          : {};

  return Object.fromEntries(
    Object.entries(props).map(([name, value]) => [mapRecognitionPropName(name, aliases), value]),
  );
}

/*** Resolves one explicitly supported recognition prop alias without dynamic registry access. */
function mapRecognitionPropName(name: string, aliases: Readonly<Record<string, string>>): string {
  return name === 'columns'
    ? (aliases.columns ?? name)
    : name === 'src'
      ? (aliases.src ?? name)
      : name === 'label'
        ? (aliases.label ?? name)
        : name;
}
