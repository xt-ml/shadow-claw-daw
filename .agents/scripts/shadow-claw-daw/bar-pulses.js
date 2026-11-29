/** @import { TimeSignature } from "../types.js" */
import { PPQN } from "./ppqn.js";
import { beatsPerBar } from "./beats-per-bar.js";

/**
 * Returns the number of PPQN pulses in one bar for the given time signature.
 *
 * @param {TimeSignature} [signature=[4, 4]]
 * @returns {number}
 */
export function barPulses(signature = [4, 4]) {
  return Math.round(beatsPerBar(signature) * PPQN.Quarter);
}
