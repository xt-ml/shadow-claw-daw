import test from "node:test";
import assert from "node:assert/strict";
import { calculateBarsAdjustment } from "./calculate-bars-adjustment.js";

test("calculateBarsAdjustment", () => {
  assert.equal(calculateBarsAdjustment("bad", 1), 2);
  assert.equal(calculateBarsAdjustment(4, 1, true), 8);
  assert.equal(calculateBarsAdjustment(1, -1, false), 1);
  assert.equal(calculateBarsAdjustment(512, 1, true), 512);
});
