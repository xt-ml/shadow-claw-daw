import { PPQN } from "../shadow-claw-daw/ppqn.js";

/**
 * Minimum duration in PPQN ticks assigned to captured live MIDI notes.
 * @type {number}
 */
export const MIN_CAPTURED_NOTE_DURATION = Math.round(
  (PPQN.Quarter || 960) / 32,
);
