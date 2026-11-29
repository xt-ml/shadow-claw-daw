/** @import { XmlNode } from "../types.js" */

/**
 * @typedef {XmlNode & { text: string }} XmlElementNode
 */

/**
 * Creates an XML element descriptor.
 *
 * @param {string} tag - XML element tag name
 * @param {Record<string, string>} [attributes={}] - Element attributes map
 * @param {(XmlNode | string)[] | XmlNode | string} [children=[]] - Child nodes or text strings
 * @returns {XmlElementNode} Constructed XML element node
 */
export function xmlElement(tag, attributes = {}, children = []) {
  return {
    tag,
    attributes: { ...attributes },
    children: Array.isArray(children) ? children : [children],
    text: "",
  };
}
