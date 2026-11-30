import test from "node:test";
import assert from "node:assert/strict";
import { renderSpectrumSvg } from "./render-spectrum-svg.js";

test("renderSpectrumSvg covers log/linear scales, stride, out-of-range bins, peak, and cursor", () => {
  const emptySvg = renderSpectrumSvg();
  assert.ok(emptySvg.includes("<svg"));
  assert.ok(!emptySvg.includes("<circle"));

  // Log scale with > 240 bins, peak, and cursor
  const freqs = [];
  const mags = [];
  for (let i = 0; i < 500; i++) {
    freqs.push(i * 45);
    mags.push(-60 + (i % 40));
  }
  const logSvg = renderSpectrumSvg({
    frequencies: freqs,
    magnitudesDb: mags,
    scale: "log",
    minFreq: 20,
    maxFreq: 20000,
    peakFreq: 440,
    peakDb: -12,
    peakNote: "A4",
    cursorFreq: 1000,
  });
  assert.ok(logSvg.includes("<path"));
  assert.ok(logSvg.includes("440 Hz (A4)"));
  assert.ok(logSvg.includes('stroke-dasharray="3 3"'));

  // Linear scale with all bins outside [fMin, fMax] and out-of-range cursor / fallback bounds
  const linSvg = renderSpectrumSvg({
    frequencies: [1, 5, 10],
    magnitudesDb: [-10, -20, -30],
    scale: "linear",
    minFreq: 0,
    maxFreq: 0,
    minDb: null,
    maxDb: null,
    peakFreq: 10,
    cursorFreq: 25000,
  });
  assert.ok(linSvg.includes("2k"));
  assert.ok(!linSvg.includes("<path"));
  assert.ok(!linSvg.includes('stroke-dasharray="3 3"'));

  // Linear scale with in-range bins & cursor < fMin
  const linInRange = renderSpectrumSvg({
    frequencies: [10, 500, 2000, 30000],
    magnitudesDb: [-50, -20, -10, -40],
    scale: "linear",
    minFreq: 20,
    maxFreq: 10000,
    peakFreq: 2000,
    peakDb: -10,
    peakNote: "B6",
    cursorFreq: 5,
  });
  assert.ok(linInRange.includes("<path"));
  assert.ok(!linInRange.includes('stroke-dasharray="3 3"'));
});
