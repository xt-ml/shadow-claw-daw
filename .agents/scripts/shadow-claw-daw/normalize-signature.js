/** @import { TimeSignature } from "../types.js" */

/**
 * Normalizes a time signature tuple `[numerator, denominator]` to valid musical bounds.
 *
 * @param {unknown} signature
 * @returns {TimeSignature}
 */
export function normalizeSignature(signature) {
  if (!Array.isArray(signature) || signature.length < 2) return [4, 4];
  const rawNum = Math.round(Number(signature[0]));
  const num = Number.isFinite(rawNum) ? Math.max(1, Math.min(16, rawNum)) : 4;
  const rawDen = Math.round(Number(signature[1]));
  const validDens = [2, 4, 8, 16];
  const den = validDens.includes(rawDen) ? rawDen : 4;
  return [num, den];
}
