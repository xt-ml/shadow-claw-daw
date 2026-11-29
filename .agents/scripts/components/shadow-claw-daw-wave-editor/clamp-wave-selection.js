/** @import { WaveSelection } from "../types.js" */

/**
 * Clamp and order a time-range selection inside [0, durationSec].
 *
 * @param {{ startSec?: number, endSec?: number, durationSec?: number }} [options={}]
 * @returns {WaveSelection & { lengthSec: number }}
 */
export function clampWaveSelection({
  startSec = 0,
  endSec = 0,
  durationSec = 0,
} = {}) {
  const maxDur = Math.max(0, Number(durationSec) || 0);
  const a = Math.max(0, Math.min(maxDur, Number(startSec) || 0));
  const b = Math.max(0, Math.min(maxDur, Number(endSec) || 0));
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  return {
    startSec: Number(start.toFixed(6)),
    endSec: Number(end.toFixed(6)),
    lengthSec: Number((end - start).toFixed(6)),
  };
}
