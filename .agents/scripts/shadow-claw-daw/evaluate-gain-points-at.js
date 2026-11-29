/** @import { GainEnvelopePoint } from "../types.js" */

/**
 * Linearly interpolates a breakpoint gain envelope at `relSec` seconds.
 *
 * @param {GainEnvelopePoint[] | null | undefined} points
 * @param {number} relSec
 * @returns {number}
 */
export function evaluateGainPointsAt(points, relSec) {
  if (!Array.isArray(points) || points.length === 0) return 1.0;
  const sorted =
    points.length === 1
      ? points
      : [...points].sort((a, b) => (a.time || 0) - (b.time || 0));
  if (relSec <= sorted[0].time) return sorted[0].value;
  if (relSec >= sorted[sorted.length - 1].time) {
    return sorted[sorted.length - 1].value;
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (relSec >= a.time && relSec <= b.time) {
      const span = b.time - a.time;
      if (span <= 1e-9) return b.value;
      const t = (relSec - a.time) / span;
      return a.value + (b.value - a.value) * t;
    }
  }
  return 1.0;
}
