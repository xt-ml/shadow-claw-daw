import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { applySpectralEdit } from "./apply-spectral-edit.js";
import { computePowerSpectrum } from "./compute-power-spectrum.js";
import { fft } from "./fft.js";
import { findBeatOnsets } from "./find-beat-onsets.js";
import { findSilenceRegions } from "./find-silence-regions.js";
import { ifft } from "./ifft.js";

describe("shadow-claw-daw-spectral-dsp edge branches", () => {
  it("covers extra branches for applySpectralEdit, computePowerSpectrum, findBeatOnsets, findSilenceRegions, fft, ifft", () => {
    const tone512 = [makeSine(512, 440, 8000, 0.5)];
    applySpectralEdit(tone512, {
      mode: "boost",
      lowFreq: 100,
      highFreq: 2000,
      gainDb: 6,
      startSec: 0,
      endSec: 0.05,
      fftSize: 256,
      sampleRate: 8000,
    });
    applySpectralEdit(tone512, {});
    computePowerSpectrum(new Float32Array(256), {
      fftSize: 256,
      sampleRate: 8000,
    });
    findBeatOnsets(new Float32Array(1024), { sampleRate: 8000 });
    findSilenceRegions([new Float32Array(1024)], { sampleRate: 8000 });
    fft(new Float32Array([1]), new Float32Array([0]));
    ifft(new Float32Array([1]), new Float32Array([0]));
  });
});
