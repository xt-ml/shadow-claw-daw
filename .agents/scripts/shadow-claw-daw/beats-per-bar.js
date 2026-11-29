/** @import { TimeSignature } from "../types.js" */

/**
 * Returns the number of quarter-note beats per bar for the given time signature.
 *
 * @param {TimeSignature} [signature=[4, 4]]
 * @returns {number}
 */
export function beatsPerBar(signature = [4, 4]) {
  const [num = 4, den = 4] = Array.isArray(signature) ? signature : [4, 4];
  return (num * 4) / den;
}
