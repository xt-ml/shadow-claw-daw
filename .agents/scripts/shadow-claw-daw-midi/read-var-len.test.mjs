import test from "node:test";
import assert from "node:assert/strict";
import { readVarLen } from "./read-var-len.js";
import { writeVarLen } from "./write-var-len.js";

test("readVarLen and writeVarLen", () => {
  // VLQ
  assert.deepEqual(readVarLen(new Uint8Array([0x00]), 0), {
    value: 0,
    bytesRead: 1,
  });
  const encodedVlq = writeVarLen(0x3fff);
  assert.deepEqual(readVarLen(new Uint8Array(encodedVlq), 0), {
    value: 0x3fff,
    bytesRead: encodedVlq.length,
  });
  assert.throws(() => readVarLen(new Uint8Array([0x81]), 0), /Unexpected end/);
});
