import { freqToNoteName } from "../../shadow-claw-daw-spectral-dsp/freq-to-note-name.js";

/**
 * @typedef {object} SpectrumBinMatch
 * @property {number} index
 * @property {number} freq
 * @property {number} db
 * @property {string} note
 */

/**
 * Find nearest frequency bin in power spectrum arrays.
 *
 * @param {Float32Array | number[]} [frequencies]
 * @param {Float32Array | number[]} [magnitudesDb]
 * @param {number} [targetFreq]
 * @returns {SpectrumBinMatch}
 */
export function findNearestSpectrumBin(
  frequencies = [],
  magnitudesDb = [],
  targetFreq = 440,
) {
  const len = Math.min(frequencies.length, magnitudesDb.length);
  if (len === 0) {
    return { index: 0, freq: 0, db: -120, note: "--" };
  }
  let bestIdx = 0;
  let minDiff = Infinity;
  for (let i = 0; i < len; i++) {
    const diff = Math.abs(frequencies[i] - targetFreq);
    if (diff < minDiff) {
      minDiff = diff;
      bestIdx = i;
    }
  }
  const freq = Number(frequencies[bestIdx] || 0);
  const db = Number(magnitudesDb[bestIdx] ?? -120);
  return {
    index: bestIdx,
    freq,
    db,
    note: freqToNoteName(freq),
  };
}
