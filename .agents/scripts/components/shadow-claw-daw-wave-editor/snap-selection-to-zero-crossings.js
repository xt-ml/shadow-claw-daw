/** @import { WaveSelection } from "../types.js" */

import { clampWaveSelection } from "./clamp-wave-selection.js";
import { findNearestZeroCrossing } from "../../shadow-claw-daw-audio-dsp/find-nearest-zero-crossing.js";

/**
 * Snap selection endpoints to nearest upward zero crossings.
 *
 * @param {Float32Array[]} channels
 * @param {Partial<WaveSelection>} [selection={}]
 * @param {number} [sampleRate=44100]
 * @returns {WaveSelection & { lengthSec: number }}
 */
export function snapSelectionToZeroCrossings(
  channels,
  selection = {},
  sampleRate = 44100,
) {
  const sr = Math.max(1, Number(sampleRate) || 44100);
  const len = channels?.[0]?.length || 0;
  if (!len) {
    return clampWaveSelection(selection);
  }
  const durSec = len / sr;
  const clamped = clampWaveSelection({ ...selection, durationSec: durSec });
  const startSample = Math.round(clamped.startSec * sr);
  const endSample = Math.round(clamped.endSec * sr);

  const zcStart = findNearestZeroCrossing(channels, startSample, sr);
  const zcEnd = findNearestZeroCrossing(channels, endSample, sr);
  return clampWaveSelection({
    startSec: zcStart.timeSec,
    endSec: zcEnd.timeSec,
    durationSec: durSec,
  });
}
