import test from "node:test";
import assert from "node:assert/strict";
import { computeStepVelocity } from "./compute-step-velocity.js";

test("computeStepVelocity", () => {
  assert.equal(computeStepVelocity(null, 0), 0);
  assert.equal(
    computeStepVelocity([{ position: 0 }, { position: 0, velocity: 0.9 }], 0),
    0.9,
  );
  assert.equal(computeStepVelocity([{ position: 0, velocity: 0.5 }], 1), 0);
});
