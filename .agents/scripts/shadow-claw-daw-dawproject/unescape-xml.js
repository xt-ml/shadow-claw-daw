/**
 * Unescapes XML entity characters.
 *
 * @param {string | null | undefined} str - Input XML string to unescape
 * @returns {string} Unescaped plain string
 */
export function unescapeXml(str) {
  if (!str) return "";
  return str
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
