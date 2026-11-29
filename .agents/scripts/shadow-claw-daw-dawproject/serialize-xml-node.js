/** @import { XmlNode } from "../types.js" */
import { escapeXml } from "./escape-xml.js";

/**
 * Serializes an XML element AST or text node into a formatted XML string.
 *
 * @param {(XmlNode & { text?: string }) | string} node - XML element or text node
 * @param {number} [indent=0] - Indentation depth
 * @returns {string} Serialized XML fragment
 */
export function serializeXmlNode(node, indent = 0) {
  if (typeof node === "string") {
    return escapeXml(node);
  }
  const spaces = "    ".repeat(indent);
  const attrs = Object.entries(node.attributes || {})
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => ` ${k}="${escapeXml(String(v))}"`)
    .join("");

  if (!node.children || node.children.length === 0) {
    if (node.text) {
      return `${spaces}<${node.tag}${attrs}>${escapeXml(node.text)}</${node.tag}>`;
    }
    return `${spaces}<${node.tag}${attrs}/>`;
  }

  // If only simple string children
  if (node.children.length === 1 && typeof node.children[0] === "string") {
    return `${spaces}<${node.tag}${attrs}>${escapeXml(node.children[0])}</${node.tag}>`;
  }

  const childLines = node.children
    .map((c) => serializeXmlNode(c, indent + 1))
    .join("\n");

  return `${spaces}<${node.tag}${attrs}>\n${childLines}\n${spaces}</${node.tag}>`;
}
