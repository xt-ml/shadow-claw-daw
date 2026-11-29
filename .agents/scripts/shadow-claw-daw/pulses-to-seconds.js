import { PPQN } from "./ppqn.js";

/**
 * Converts a PPQN pulse duration or position to seconds at the given BPM.
 *
 * @param {number} pulses
 * @param {number} bpm
 * @returns {number}
 */
export function pulsesToSeconds(pulses, bpm) {
  return (pulses * 60) / PPQN.Quarter / bpm;
}
