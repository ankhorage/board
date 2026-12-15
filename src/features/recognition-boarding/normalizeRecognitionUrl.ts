/*** Normalizes a URL for page identity comparison by dropping the hash and a trailing slash; unparseable input is kept as-is. */
export function normalizeRecognitionUrl(url: string): string {
  if (!URL.canParse(url)) {
    return url;
  }

  const parsed = new URL(url);
  parsed.hash = '';
  return parsed.toString().replace(/\/$/u, '');
}
