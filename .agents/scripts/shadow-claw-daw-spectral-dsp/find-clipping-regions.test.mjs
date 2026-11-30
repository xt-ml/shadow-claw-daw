import test from "node:test";
import assert from "node:assert/strict";
import { findClippingRegions } from "./find-clipping-regions.js";

test("findClippingRegions edge cases", () => {
  const clip = new Float32Array([0, 0, 1, 1, 1, 1]);
  assert.equal(findClippingRegions([clip], { minConsecutive: 3 }).length, 1);
  assert.equal(findClippingRegions(null).length, 0);
});
