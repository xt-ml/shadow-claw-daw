import test from "node:test";
import assert from "node:assert/strict";
import { computeWaveformPeaks } from "./compute-waveform-peaks.js";

test("recorder: computeWaveformPeaks covers AudioBuffer, Float32Array, small arrays, empty, and invalid inputs", () => {
  assert.deepEqual(computeWaveformPeaks(null, 8), []);
  assert.deepEqual(computeWaveformPeaks([0.5], 0), []);
  assert.deepEqual(computeWaveformPeaks({ foo: 1 }, 4), []);
  assert.deepEqual(computeWaveformPeaks(new Float32Array(0), 4), [0, 0, 0, 0]);

  // Small array (blockSize <= 1) with numPeaks > length
  const small = computeWaveformPeaks([0.2, -1.5, 0.5], 5);
  assert.deepEqual(small, [0.2, 1, 0.5, 0, 0]);

  // Normal array (blockSize > 1)
  const pcm = new Float32Array([
    0.1, -0.4, 0.2, 0.8, -0.9, 0.3, 0.0, 0.5, -0.6,
  ]);
  const peaks = computeWaveformPeaks(pcm, 3);
  assert.equal(peaks.length, 3);
  assert.equal(peaks[0], 0.4);
  assert.equal(peaks[1], 0.9);
  assert.equal(peaks[2], 0.6);

  // AudioBuffer-like
  const ab = {
    getChannelData: () => new Float32Array([0.25, -0.75, 0.5, 0.1]),
  };
  const abPeaks = computeWaveformPeaks(ab, 2);
  assert.deepEqual(abPeaks, [0.75, 0.5]);
});
