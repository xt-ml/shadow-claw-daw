import test from "node:test";
import assert from "node:assert/strict";
import { mapSpectrogramColor } from "./map-spectrogram-color.js";

test("mapSpectrogramColor edge cases", () => {
  for (const p of ["grayscale", "inverseGrayscale", "classic", "roseus", ""]) {
    for (const v of [0.1, 0.35, 0.6, 0.9]) {
      assert.equal(mapSpectrogramColor(v, p).length, 3);
    }
  }
});
