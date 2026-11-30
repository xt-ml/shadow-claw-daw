import test from "node:test";
import assert from "node:assert/strict";
import { calculateSliderValueFromPointer } from "./calculate-slider-value-from-pointer.js";

test("calculateSliderValueFromPointer", () => {
  assert.equal(
    calculateSliderValueFromPointer({ clientY: 50, rect: null, min: 5 }),
    5,
  );
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 50,
      rect: { height: 0, bottom: 100 },
    }),
    0,
  );
  // Small height <= padding * 2 branch
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 5,
      rect: { height: 10, bottom: 10 },
      padding: 8,
    }),
    50,
  );
  // Normal height > padding * 2 branch
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 58,
      rect: { height: 116, bottom: 116 },
      padding: 8,
    }),
    50,
  );
});
