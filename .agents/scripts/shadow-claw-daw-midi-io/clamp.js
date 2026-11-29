/**
 * Clamps a numeric value to the inclusive range `[min, max]`.
 *
 * @param {number} val - Value to clamp
 * @param {number} min - Lower bound
 * @param {number} max - Upper bound
 * @returns {number} Clamped value
 */
export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
