import { PPQN } from "./ppqn.js";

/**
 * Converts a 16th-note step index (or step count) into PPQN pulses.
 *
 * @param {number} step
 * @returns {number}
 */
export function stepToPpqn(step) {
  return Math.round(step * PPQN.SemiQuaver);
}
