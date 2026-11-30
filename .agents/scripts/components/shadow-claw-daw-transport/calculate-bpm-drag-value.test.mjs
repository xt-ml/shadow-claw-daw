import test from "node:test";
import assert from "node:assert/strict";
import { calculateBpmDragValue } from "./calculate-bpm-drag-value.js";

test("calculateBpmDragValue", () => {
  assert.equal(
    calculateBpmDragValue({ startY: "x", currentY: 10, startValue: 120.4 }),
    120,
  );
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 80,
      startValue: 120,
      shiftKey: true,
    }),
    122,
  );
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 80,
      startValue: 120,
      shiftKey: false,
    }),
    130,
  );
  assert.equal(
    calculateBpmDragValue({ startY: 100, currentY: -1000, startValue: 290 }),
    300,
  );
});
