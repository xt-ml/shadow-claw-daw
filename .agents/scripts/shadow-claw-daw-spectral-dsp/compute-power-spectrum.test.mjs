import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { computePowerSpectrum } from "./compute-power-spectrum.js";

test("computePowerSpectrum edge cases", () => {
  assert.equal(computePowerSpectrum(new Float32Array(0)).peakDb, -120);
  assert.ok(
    computePowerSpectrum(makeSine(64, 440, 8000, 0.5), {
      fftSize: 256,
      sampleRate: 8000,
    }).frequencies.length > 0,
  );
});
