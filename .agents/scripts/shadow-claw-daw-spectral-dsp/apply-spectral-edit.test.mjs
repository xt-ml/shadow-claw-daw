import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { applySpectralEdit } from "./apply-spectral-edit.js";

test("applySpectralEdit edge cases", () => {
  const shortCh = [makeSine(512, 440, 8000, 0.5)];
  for (const mode of ["attenuate", "isolate", "notch", "bandpass", "delete"]) {
    const ed = applySpectralEdit(shortCh, {
      mode,
      lowFreq: 200,
      highFreq: 1000,
      gainDb: -12,
      fftSize: 256,
      sampleRate: 8000,
    });
    assert.equal(ed.channels.length, 1);
  }
});
