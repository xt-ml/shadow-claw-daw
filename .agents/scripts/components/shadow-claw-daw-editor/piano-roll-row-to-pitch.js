import { MAX_PITCH } from "./max-pitch.js";

/**
 * Converts a 0-indexed piano roll row index (top-down) to a MIDI pitch number.
 *
 * @param {number} row
 * @returns {number}
 */
export function pianoRollRowToPitch(row) {
  return MAX_PITCH - row;
}
