/**
 * Calculates clamped project length in bars from a horizontal handle drag.
 *
 * @param {object} options
 * @param {number} [options.startBars=1] - Initial project length in bars
 * @param {number} [options.deltaX=0] - Horizontal drag distance in pixels
 * @param {number} [options.pxPerBar=60] - Pixels per bar scale factor
 * @returns {number} Clamped bar count in [1, 512]
 */
export function calculateProjectBarsFromDrag({
  startBars = 1,
  deltaX = 0,
  pxPerBar = 60,
}) {
  const step = Math.max(8, Number(pxPerBar) || 60);
  const bars = Math.round((Number(startBars) || 1) + deltaX / step);
  return Math.max(1, Math.min(512, bars));
}
