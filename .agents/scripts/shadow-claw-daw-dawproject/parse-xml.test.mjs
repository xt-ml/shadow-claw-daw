import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { escapeXml } from "./escape-xml.js";
import { parseXml } from "./parse-xml.js";
import { serializeXmlNode } from "./serialize-xml-node.js";
import { xmlElement } from "./xml-element.js";

describe("parseXml & XML serialization", () => {
  it("covers escapeXml, serializeXmlNode, xmlElement, and parseXml edge cases", () => {
    assert.equal(escapeXml(null), "");
    assert.equal(serializeXmlNode("a & b"), "a &amp; b");
    assert.equal(
      serializeXmlNode({
        tag: "Note",
        attributes: { a: null, b: "1" },
        text: "hi",
        children: [],
      }),
      '<Note b="1">hi</Note>',
    );
    assert.equal(
      serializeXmlNode({ tag: "Empty", attributes: {}, children: [] }),
      "<Empty/>",
    );
    assert.equal(serializeXmlNode({ tag: "Bare" }), "<Bare/>");
    assert.equal(xmlElement("Tag").tag, "Tag");
    assert.equal(xmlElement("X", null, ["hi"]).tag, "X");

    // parseXml text nodes, single-quoted attrs, mismatched closing tag, malformed errors
    const parsed = parseXml("<!-- c --><Root a='1'>hello<Child/>world</Root>");
    assert.equal(parsed.attributes.a, "1");
    assert.match(parsed.text, /hello/);
    assert.throws(() => parseXml(""));
    assert.throws(() => parseXml("<Unclosed"));
    assert.throws(() => parseXml("<Root></Root"));
    const mis = parseXml("<Root><A></B></Root>");
    assert.equal(mis.tag, "Root");
  });
});
