import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

type ParseResult =
  | { readonly document: WebsiteRecognitionDocument; readonly ok: true }
  | { readonly message: string; readonly ok: false };

/*** Checks that an absolute URL string parses. */
function isAbsoluteUrl(value: string): boolean {
  return URL.canParse(value);
}

/*** Validates untrusted JSON as a `WebsiteRecognitionDocument` with an explicit failure message. */
export function parseWebsiteRecognitionDocument(input: unknown): ParseResult {
  if (!isRecognitionDocument(input)) {
    return {
      message:
        'Input is not a WebsiteRecognitionDocument (schemaVersion 1) with well-formed site, pages, nodes and media.',
      ok: false,
    };
  }

  if (!isAbsoluteUrl(input.site.url)) {
    return { message: 'Recognition site.url must be an absolute URL.', ok: false };
  }

  if (input.pages.length === 0) {
    return { message: 'Recognition document contains no pages to board.', ok: false };
  }

  const pageIds = input.pages.map((page) => page.id);
  if (new Set(pageIds).size !== pageIds.length) {
    return { message: 'Recognition page ids must be unique.', ok: false };
  }

  return { document: input, ok: true };
}
/*** Narrows unknown input to a plain object without trusting its keys. */
function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/*** Checks that a value is a non-empty string. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/*** Checks that a value is an array of strings. */
function isStringArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/*** Checks one retained prop entry by the name Board reads. */
function isRecognizedProp(value: unknown): boolean {
  return isObject(value) && isNonEmptyString(value.name) && 'value' in value;
}

/*** Checks one viewport-specific variant and its retained props. */
function isResponsiveVariant(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.viewportId) &&
    Array.isArray(value.props) &&
    value.props.every(isRecognizedProp)
  );
}

/*** Checks one observed navigation entry by the fields Board reads. */
function isNavigationItem(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.label === 'string' &&
    typeof value.url === 'string' &&
    typeof value.sourceRef === 'string'
  );
}

/*** Checks one recognized media entry and its optional app asset reference. */
function isRecognizedMedia(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.id) &&
    typeof value.originalUrl === 'string' &&
    isStringArray(value.sourceRefs) &&
    (value.asset === null || (isObject(value.asset) && isNonEmptyString(value.asset.mediaId)))
  );
}

/*** Checks the recognized-node metadata shape Board consumes. */
function isRecognizedNode(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.componentType) &&
    isStringArray(value.sourceRefs) &&
    typeof value.confidence === 'number' &&
    Array.isArray(value.props) &&
    value.props.every(isRecognizedProp) &&
    Array.isArray(value.responsive) &&
    value.responsive.every(isResponsiveVariant) &&
    (value.status === 'recognized' || value.status === 'unresolved') &&
    (value.unresolved === null ||
      (isObject(value.unresolved) &&
        typeof value.unresolved.reason === 'string' &&
        isStringArray(value.unresolved.sourceRefs)))
  );
}

/*** Checks a recursive UiNode tree for the identity fields Board relies on. */
function isUiTree(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.type) &&
    (value.props === undefined || isObject(value.props)) &&
    (value.children === undefined ||
      (Array.isArray(value.children) && value.children.every(isUiTree)))
  );
}

/*** Checks one recognized page, its root UiNode tree and its node metadata. */
function isPageRecognition(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.url) &&
    isNonEmptyString(value.path) &&
    isUiTree(value.root) &&
    Array.isArray(value.nodes) &&
    value.nodes.every(isRecognizedNode)
  );
}

/*** Checks the site identity and the document metadata strings Board reads. */
function hasDocumentIdentity(value: Readonly<Record<string, unknown>>): boolean {
  return (
    value.schemaVersion === 1 &&
    isNonEmptyString(value.documentId) &&
    isNonEmptyString(value.observedDocumentId) &&
    isNonEmptyString(value.recognizedAt) &&
    isObject(value.source) &&
    isObject(value.site) &&
    isNonEmptyString(value.site.id) &&
    isNonEmptyString(value.site.url)
  );
}

/*** Checks the document-level fields Board reads, including every navigation, media and page entry. */
function isRecognitionDocument(value: unknown): value is WebsiteRecognitionDocument {
  return (
    isObject(value) &&
    hasDocumentIdentity(value) &&
    Array.isArray(value.navigation) &&
    value.navigation.every(isNavigationItem) &&
    Array.isArray(value.designTokens) &&
    Array.isArray(value.media) &&
    value.media.every(isRecognizedMedia) &&
    Array.isArray(value.pages) &&
    value.pages.every(isPageRecognition)
  );
}
