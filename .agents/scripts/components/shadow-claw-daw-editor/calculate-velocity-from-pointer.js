/**
 * @typedef {object} VelocityPointerCalcOptions
 * @property {number} [clientY]
 * @property {{ top: number, height: number } | DOMRect | null} [rect]
 */

/**
 * Calculates normalized note velocity (`0.05..1.0`) from a pointer Y position inside a velocity stalk.
 *
 * @param {VelocityPointerCalcOptions} [options]
 * @returns {number}
 */
export function calculateVelocityFromPointer({ clientY = 0, rect } = {}) {
  if (!rect || !rect.height || rect.height <= 0) return 0.85;
  const raw = 1 - (clientY - rect.top) / rect.height;
  const clamped = Math.max(0.05, Math.min(1, raw));
  return Math.round(clamped * 100) / 100;
}
