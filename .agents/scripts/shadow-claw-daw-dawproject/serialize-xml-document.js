/** @import { XmlNode } from "../types.js" */
import { serializeXmlNode } from "./serialize-xml-node.js";

/**
 * Serializes an XML element into a complete XML document string.
 *
 * @param {XmlNode & { text?: string }} rootNode - Root XML element node
 * @returns {string} Complete XML document with declaration header
 */
export function serializeXmlDocument(rootNode) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${serializeXmlNode(rootNode, 0)}`;
}
