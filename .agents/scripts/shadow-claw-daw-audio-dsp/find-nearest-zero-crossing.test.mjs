import test from "node:test";
import assert from "node:assert/strict";
import { findNearestZeroCrossing } from "./find-nearest-zero-crossing.js";

test("findNearestZeroCrossing edge cases", () => {
  assert.equal(findNearestZeroCrossing(new Float32Array(0), 0).sampleIndex, 0);
  assert.equal(
    typeof findNearestZeroCrossing(new Float32Array([0.5, 0.5, 0.5]), 1, 2)
      .sampleIndex,
    "number",
  );
});
