import test from "node:test";
import assert from "node:assert/strict";
import { TidalComputer } from "./tidal-computer.js";

test("TidalComputer edge cases", () => {
  const tc = new TidalComputer();
  tc.set(0, 0, 0.5);
  assert.equal(tc.compute(0.3), 1.0);
  tc.set(0.8, -0.5, 0.3);
  assert.ok(Number.isFinite(tc.compute(0.1)));
  assert.ok(Number.isFinite(tc.compute(0.9)));
});
