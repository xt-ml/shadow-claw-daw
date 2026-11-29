/**
 * Converts a linear amplitude (`>= 0`) to decibels (floored at `-100` dB).
 *
 * @param {number} linear
 * @returns {number}
 */
export function linToDb(linear) {
  if (linear <= 1e-5) return -100;
  return 20 * Math.log10(linear);
}
