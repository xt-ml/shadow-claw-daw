import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { computeSpectrogram } from "./compute-spectrogram.js";

test("computeSpectrogram edge cases", () => {
  assert.equal(computeSpectrogram(new Float32Array(0)).columns, 1);
  for (const scale of ["linear", "logarithmic", "mel"]) {
    const sp = computeSpectrogram(makeSine(64, 440, 8000, 0.5), {
      fftSize: 128,
      scale,
      sampleRate: 8000,
    });
    assert.ok(sp.data.length > 0);
  }
});
