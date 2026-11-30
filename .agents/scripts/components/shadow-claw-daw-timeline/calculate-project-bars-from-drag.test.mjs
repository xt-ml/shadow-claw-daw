import test from "node:test";
import assert from "node:assert/strict";
import { calculateProjectBarsFromDrag } from "./calculate-project-bars-from-drag.js";

test("calculateProjectBarsFromDrag", () => {
  assert.equal(calculateProjectBarsFromDrag({}), 1);
  assert.equal(
    calculateProjectBarsFromDrag({ startBars: 4, deltaX: 120, pxPerBar: 60 }),
    6,
  );
  assert.equal(
    calculateProjectBarsFromDrag({ startBars: 0, deltaX: 100, pxPerBar: 0 }),
    3,
  );
});
