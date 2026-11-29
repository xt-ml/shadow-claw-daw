import { PPQN } from "./ppqn.js";

/**
 * Converts a duration in seconds to integer PPQN pulses at the given BPM.
 *
 * @param {number} seconds
 * @param {number} bpm
 * @returns {number}
 */
export function secondsToPulses(seconds, bpm) {
  return Math.round(((seconds * bpm) / 60) * PPQN.Quarter);
}
