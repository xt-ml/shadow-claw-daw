import { GM_DRUM_NAMES } from "./gm-drum-names.js";

/** @type {string[]} */
const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

/**
 * Formats a MIDI pitch number into a note name (e.g. `"C4"`) or GM drum label when `kind === "drums"`.
 *
 * @param {number} pitch
 * @param {string} [kind="synth"]
 * @returns {string}
 */
export function pitchToName(pitch, kind = "synth") {
  const p = Math.max(0, Math.min(127, Math.round(pitch)));
  if (kind === "drums" && GM_DRUM_NAMES[p]) {
    return GM_DRUM_NAMES[p];
  }
  const noteName = NOTE_NAMES[p % 12];
  const octave = Math.floor(p / 12) - 1;
  return `${noteName}${octave}`;
}
