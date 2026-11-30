import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { applyNoiseReduction } from "./apply-noise-reduction.js";
import { captureNoiseProfile } from "./capture-noise-profile.js";

test("applyNoiseReduction edge cases", () => {
  const prof = captureNoiseProfile([makeSine(64, 440, 8000, 0.1)], {
    fftSize: 256,
    sampleRate: 8000,
  });
  const shortCh = [makeSine(512, 440, 8000, 0.5)];
  assert.throws(() => applyNoiseReduction(shortCh, null));
  assert.equal(
    applyNoiseReduction(shortCh, prof, { residue: true, sampleRate: 8000 })
      .channels.length,
    1,
  );
});
