import test from "node:test";
import assert from "node:assert/strict";
import { mapValueToNormalized } from "./map-value-to-normalized.js";

test("mapValueToNormalized handles linear, exponential, clamping, and degenerate bounds", () => {
  assert.equal(mapValueToNormalized(0.5), 0.5);
  assert.equal(mapValueToNormalized(-5, 0, 10), 0);
  assert.equal(mapValueToNormalized(20, 0, 10), 1);
  assert.equal(mapValueToNormalized(5, 5, 5, "linear"), 0);

  const expMid = mapValueToNormalized(200, 20, 2000, "exponential");
  assert.ok(Math.abs(expMid - 0.5) < 1e-6);

  const expZeroMin = mapValueToNormalized(1, 0, 100, "exponential");
  assert.ok(expZeroMin > 0 && expZeroMin < 1);
});
