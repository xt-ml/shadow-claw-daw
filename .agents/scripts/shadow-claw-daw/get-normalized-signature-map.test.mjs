import test from "node:test";
import assert from "node:assert/strict";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";

test("getNormalizedSignatureMap edge cases", () => {
  const sigMap = getNormalizedSignatureMap({
    signature: [4, 4],
    signatureMap: [
      { bar: 3, nominator: 6, denominator: 8 },
      { bar: 3, signature: [3, 4] },
      { bar: 1, signature: [4, 4] },
      null,
    ],
  });
  assert.ok(sigMap.length >= 2);
});
