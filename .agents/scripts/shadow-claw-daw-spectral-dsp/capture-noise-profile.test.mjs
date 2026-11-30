import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { captureNoiseProfile } from "./capture-noise-profile.js";

test("captureNoiseProfile edge cases", () => {
  assert.equal(captureNoiseProfile([]).frameCount, 0);
  const prof = captureNoiseProfile([makeSine(64, 440, 8000, 0.1)], {
    fftSize: 256,
    sampleRate: 8000,
  });
  assert.ok(prof.frameCount > 0);
});
