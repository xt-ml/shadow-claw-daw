/** @import { TimeSignature } from "../../types.js" */

/**
 * Parses a "num/den" time signature string into a validated [num, den] tuple.
 *
 * @param {unknown} sigStr
 * @returns {TimeSignature}
 */
export function parseSignatureString(sigStr) {
  if (typeof sigStr !== "string") return [4, 4];
  const match = sigStr.trim().match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!match) return [4, 4];
  const num = Math.max(1, Math.min(16, Number(match[1])));
  const den = Number(match[2]);
  return [num, [2, 4, 8, 16].includes(den) ? den : 4];
}
