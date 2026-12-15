import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

type ParseResult =
  | { readonly document: WebsiteRecognitionDocument; readonly ok: true }
  | { readonly message: string; readonly ok: false };

/*** Narrows unknown input to a plain object without trusting its keys. */
function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/*** Checks that a value is a non-empty string. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/*** Checks the recognized-node metadata shape Board consumes. */
function isRecognizedNode(value: unknown): boolean {
  return (
    isObject(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.componentType) &&
    Array.isArray(value.sourceRefs) &&
    typeof value.confidence === 'number' &&
    Array.isArray(value.props) &&
    Array.isArray(value.responsive) &&
    (value.status === 'recognized' || value.status === 'unresolved') &&
    (value.unresolved === null || isObject(value.unresolved))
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

/*** Checks the document-level fields Board reads. */
function isRecognitionDocument(value: unknown): value is WebsiteRecognitionDocument {
  return (
    isObject(value) &&
    value.schemaVersion === 1 &&
    isNonEmptyString(value.documentId) &&
    isNonEmptyString(value.observedDocumentId) &&
    isNonEmptyString(value.recognizedAt) &&
    isObject(value.source) &&
    isObject(value.site) &&
    isNonEmptyString(value.site.id) &&
    isNonEmptyString(value.site.url) &&
    Array.isArray(value.navigation) &&
    Array.isArray(value.designTokens) &&
    Array.isArray(value.media) &&
    Array.isArray(value.pages) &&
    value.pages.every(isPageRecognition)
  );
}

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
