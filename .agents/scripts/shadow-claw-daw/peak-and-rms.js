import { linToDb } from "./lin-to-db.js";

/**
 * Computes peak dBFS, RMS dBFS, and clipping status for a Float32Array audio channel.
 *
 * @param {Float32Array} channelData
 * @returns {{ peakDb: number, rmsDb: number, clipping: boolean }}
 */
export function peakAndRms(channelData) {
  let peak = 0;
  let sumSq = 0;
  const len = channelData.length;

  for (let i = 0; i < len; i++) {
    const val = Math.abs(channelData[i]);
    if (val > peak) peak = val;
    sumSq += val * val;
  }

  const rms = len > 0 ? Math.sqrt(sumSq / len) : 0;
  return {
    peakDb: linToDb(peak),
    rmsDb: linToDb(rms),
    clipping: peak >= 1.0,
  };
}
