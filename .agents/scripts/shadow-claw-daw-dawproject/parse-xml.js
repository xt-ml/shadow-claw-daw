import { unescapeXml } from "./unescape-xml.js";

/**
 * @typedef {object} ParsedXmlNode
 * @property {string} tag
 * @property {Record<string, string>} attributes
 * @property {ParsedXmlNode[]} children
 * @property {string} text
 */

/**
 * @typedef {{ text: string }} ParsedXmlTextNode
 */

/**
 * Pure-JS zero-dependency XML tree parser.
 * Converts an XML string into an AST `{ tag, attributes, children, text }`.
 *
 * @param {string} xmlString - Raw XML document string
 * @returns {ParsedXmlNode} Root AST node
 */
export function parseXml(xmlString) {
  // Strip XML declaration, doctypes, and comments
  const clean = xmlString
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();

  let pos = 0;
  const len = clean.length;

  /**
   * @param {string} attrStr
   * @returns {Record<string, string>}
   */
  function parseAttributes(attrStr) {
    /** @type {Record<string, string>} */
    const attrs = {};
    const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let match;
    while ((match = attrRegex.exec(attrStr)) !== null) {
      attrs[match[1]] = unescapeXml(
        match[2] !== undefined ? match[2] : match[3],
      );
    }
    return attrs;
  }

  /**
   * @returns {ParsedXmlNode | ParsedXmlTextNode | null}
   */
  function parseNode() {
    // Skip whitespace
    while (pos < len && /\s/.test(clean[pos])) pos++;
    if (pos >= len) return null;

    if (clean[pos] !== "<") {
      // Text node
      const start = pos;
      while (pos < len && clean[pos] !== "<") pos++;
      const text = unescapeXml(clean.slice(start, pos).trim());
      return text ? { text } : null;
    }

    if (clean.slice(pos, pos + 2) === "</") {
      return null; // Closing tag encountered by caller
    }

    // Opening or self-closing tag
    const tagEnd = clean.indexOf(">", pos);
    if (tagEnd === -1) throw new Error(`Malformed XML near position ${pos}`);

    const tagContent = clean.slice(pos + 1, tagEnd).trim();
    const isSelfClosing = tagContent.endsWith("/");
    const tagBody = isSelfClosing ? tagContent.slice(0, -1).trim() : tagContent;

    const firstSpace = tagBody.search(/\s/);
    /** @type {string} */
    let tagName;
    let attrStr = "";
    if (firstSpace === -1) {
      tagName = tagBody;
    } else {
      tagName = tagBody.slice(0, firstSpace);
      attrStr = tagBody.slice(firstSpace + 1);
    }

    const attributes = parseAttributes(attrStr);
    pos = tagEnd + 1;

    if (isSelfClosing) {
      return { tag: tagName, attributes, children: [], text: "" };
    }

    // Parse children until closing tag
    /** @type {ParsedXmlNode[]} */
    const children = [];
    let text = "";

    while (pos < len) {
      // Check for closing tag
      if (clean.slice(pos, pos + 2) === "</") {
        const closeEnd = clean.indexOf(">", pos);
        if (closeEnd === -1)
          throw new Error(`Malformed closing tag near position ${pos}`);
        const closeTag = clean.slice(pos + 2, closeEnd).trim();
        pos = closeEnd + 1;
        if (closeTag !== tagName) {
          // Mismatched closing tag, close current and let caller handle
        }
        break;
      }

      if (clean[pos] === "<") {
        const child = parseNode();
        if (child) {
          if (!("tag" in child) || !child.tag) {
            text += (text ? " " : "") + child.text;
          } else {
            children.push(child);
          }
        }
      } else {
        const textStart = pos;
        while (pos < len && clean[pos] !== "<") pos++;
        const t = unescapeXml(clean.slice(textStart, pos).trim());
        if (t) text += (text ? " " : "") + t;
      }
    }

    return { tag: tagName, attributes, children, text };
  }

  const root = parseNode();
  if (!root || !("tag" in root)) {
    throw new Error("Failed to parse XML: empty document");
  }
  return root;
}
