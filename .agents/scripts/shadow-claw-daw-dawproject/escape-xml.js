/**
 * Escapes XML entity characters.
 *
 * @param {string | null | undefined} str - Input string to escape
 * @returns {string} Escaped XML string
 */
export function escapeXml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
