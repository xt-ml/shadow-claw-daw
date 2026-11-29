/** @import { GainEnvelopePoint } from "../types.js" */

/**
 * Sanitizes, clamps, sorts, and deduplicates clip gain envelope points.
 *
 * @param {GainEnvelopePoint[] | null | undefined} points
 * @param {number} [maxSec=Infinity]
 * @returns {GainEnvelopePoint[]}
 */
export function normalizeGainEnvelope(points, maxSec = Infinity) {
  if (!Array.isArray(points)) return [];
  /** @type {GainEnvelopePoint[]} */
  const cleaned = [];
  for (const pt of points) {
    if (!pt || typeof pt !== "object") continue;
    const rawT = Number(pt.time);
    const rawV = Number(pt.value);
    if (!Number.isFinite(rawT) || !Number.isFinite(rawV)) continue;
    const clampedT = Number.isFinite(maxSec)
      ? Math.max(0, Math.min(maxSec, rawT))
      : Math.max(0, rawT);
    const clampedV = Math.max(0, Math.min(2, rawV));
    cleaned.push({
      time: Number(clampedT.toFixed(6)),
      value: Number(clampedV.toFixed(6)),
    });
  }
  cleaned.sort((a, b) => a.time - b.time);
  /** @type {GainEnvelopePoint[]} */
  const deduped = [];
  for (const pt of cleaned) {
    if (
      deduped.length > 0 &&
      Math.abs(deduped[deduped.length - 1].time - pt.time) <= 1e-4
    ) {
      deduped[deduped.length - 1] = pt;
    } else {
      deduped.push(pt);
    }
  }
  return deduped;
}
