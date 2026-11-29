/**
 * @typedef {object} MeterSegmentsState
 * @property {number} litCount
 * @property {boolean} isClipping
 */

/**
 * Computes how many meter segments should be lit and whether the signal is clipping.
 *
 * @param {number} peakDb
 * @param {number} [numSegments]
 * @returns {MeterSegmentsState}
 */
export function computeMeterSegments(peakDb, numSegments = 12) {
  if (peakDb <= -60) {
    return { litCount: 0, isClipping: false };
  }
  // Range: -48 dB to 0 dB
  const minDb = -48;
  const maxDb = 0;
  const norm = Math.max(0, Math.min(1, (peakDb - minDb) / (maxDb - minDb)));
  const litCount = Math.round(norm * numSegments);
  const isClipping = peakDb > 0.0;
  return { litCount, isClipping };
}
