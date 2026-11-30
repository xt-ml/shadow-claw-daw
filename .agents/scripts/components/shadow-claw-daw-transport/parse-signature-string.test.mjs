import test from "node:test";
import assert from "node:assert/strict";
import { parseSignatureString } from "./parse-signature-string.js";

test("parseSignatureString", () => {
  assert.deepEqual(parseSignatureString(123), [4, 4]);
  assert.deepEqual(parseSignatureString("invalid"), [4, 4]);
  assert.deepEqual(parseSignatureString("7/8"), [7, 8]);
  assert.deepEqual(parseSignatureString("5/3"), [5, 4]); // unsupported denominator -> 4
  assert.deepEqual(parseSignatureString("0/16"), [1, 16]);
});
