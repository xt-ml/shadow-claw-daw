import test from "node:test";
import assert from "node:assert/strict";
import { createWaveshaperCurve } from "./create-waveshaper-curve.js";

test("createWaveshaperCurve edge cases", () => {
  assert.equal(createWaveshaperCurve("unknown_eq", 6, 64).length, 64);
  assert.equal(createWaveshaperCurve(undefined, undefined, 64).length, 64);
});
