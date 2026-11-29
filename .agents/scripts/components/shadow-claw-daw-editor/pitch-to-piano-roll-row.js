import { MAX_PITCH } from "./max-pitch.js";
import { MIN_PITCH } from "./min-pitch.js";

/**
 * Converts a MIDI pitch number to a clamped 0-indexed piano roll row index.
 *
 * @param {number} pitch
 * @returns {number}
 */
export function pitchToPianoRollRow(pitch) {
  const p = Math.max(MIN_PITCH, Math.min(MAX_PITCH, Math.round(pitch)));
  return MAX_PITCH - p;
}
