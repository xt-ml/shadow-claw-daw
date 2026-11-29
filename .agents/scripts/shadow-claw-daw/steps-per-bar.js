/** @import { TimeSignature } from "../types.js" */
import { beatsPerBar } from "./beats-per-bar.js";

/**
 * Returns the number of 16th-note steps in one bar for the given time signature.
 *
 * @param {TimeSignature} [signature=[4, 4]]
 * @returns {number}
 */
export function stepsPerBar(signature = [4, 4]) {
  return Math.max(1, Math.round(beatsPerBar(signature) * 4));
}
