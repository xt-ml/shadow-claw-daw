/** @type {readonly string[]} */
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
 * Converts a MIDI pitch number (0-127) to its scientific pitch notation name (e.g. `C4`).
 *
 * @param {number} pitch
 * @returns {string}
 */
export function pitchToNoteName(pitch) {
  const p = Math.max(0, Math.min(127, Math.round(Number(pitch) || 0)));
  const name = NOTE_NAMES[p % 12];
  const octave = Math.floor(p / 12) - 1;
  return `${name}${octave}`;
}
