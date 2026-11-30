import test from "node:test";
import assert from "node:assert/strict";
import { calculateVelocityFromPointer } from "./calculate-velocity-from-pointer.js";

test("calculateVelocityFromPointer", () => {
  assert.equal(calculateVelocityFromPointer(), 0.85);
  assert.equal(
    calculateVelocityFromPointer({ clientY: 10, rect: { top: 0, height: 0 } }),
    0.85,
  );
  assert.equal(
    calculateVelocityFromPointer({ clientY: 20, rect: { top: 0, height: 40 } }),
    0.5,
  );
});
