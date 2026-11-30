import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { renderSpectrogramSvg } from "./render-spectrogram-svg.js";

test("renderSpectrogramSvg", () => {
  const emptySg = renderSpectrogramSvg();
  assert.match(emptySg, /scdaw-wave__svg--spectrogram/);

  const wideData = new Float32Array(80 * 8).fill(0.5);
  wideData[0] = 0; // cover || 0 branch
  const sgWithFreq = renderSpectrogramSvg({
    spectrogram: {
      columns: 80,
      rows: 8,
      data: wideData,
      minFreq: 20,
      maxFreq: 16000,
    },
    palette: "grayscale",
    width: 400,
    height: 120,
    freqSelection: { lowFreq: 4000, highFreq: 1000 }, // swapped order
  });
  assert.match(sgWithFreq, /scdaw-wave__freq-selection/);

  // freqSelection with default minFreq/maxFreq fallbacks and explicit maxFreq
  const sgDefaultFreq = renderSpectrogramSvg({
    spectrogram: { columns: 4, rows: 4, data: new Float32Array(16) },
    freqSelection: { lowFreq: 200, highFreq: 800 },
  });
  assert.match(sgDefaultFreq, /scdaw-wave__freq-selection/);
  const sgExplicitMax = renderSpectrogramSvg({
    spectrogram: { columns: 4, rows: 4, data: new Float32Array(16) },
    freqSelection: { lowFreq: 200, highFreq: 800, maxFreq: 8000 },
  });
  assert.match(sgExplicitMax, /scdaw-wave__freq-selection/);
  const sgNonFinite = renderSpectrogramSvg({
    spectrogram: { columns: 4, rows: 4, data: new Float32Array(16) },
    freqSelection: { lowFreq: NaN, highFreq: 800 },
  });
  assert.doesNotMatch(sgNonFinite, /scdaw-wave__freq-selection/);
});
