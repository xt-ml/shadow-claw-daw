/**
 * Adjusts project length in bars with Shift+click x4 multiplier and [1, 512] clamping.
 *
 * @param {number} currentBars
 * @param {number} delta
 * @param {boolean} [shiftKey=false]
 * @returns {number}
 */
export function calculateBarsAdjustment(currentBars, delta, shiftKey = false) {
  const base = Number.isFinite(Number(currentBars)) ? Number(currentBars) : 1;
  const step = shiftKey ? delta * 4 : delta;
  return Math.max(1, Math.min(512, Math.round(base + step)));
}
