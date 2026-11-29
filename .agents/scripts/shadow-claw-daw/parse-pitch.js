import { GM_DRUMS } from "./gm-drums.js";

/**
 * Parses a MIDI note number, note name (e.g. `"C#4"`), or GM drum name (e.g. `"kick"`) into a clamped MIDI pitch (`0..127`).
 *
 * @param {number | string} pitchInput
 * @returns {number}
 */
export function parsePitch(pitchInput) {
  if (typeof pitchInput === "number") {
    return Math.max(0, Math.min(127, Math.round(pitchInput)));
  }
  const clean = String(pitchInput || "")
    .trim()
    .toLowerCase();
  if (GM_DRUMS[clean] !== undefined) {
    return GM_DRUMS[clean];
  }
  const match = clean.match(/^([a-g][#b]?)(-?\d+)$/);
  if (!match) {
    const num = Number(pitchInput);
    if (!Number.isNaN(num)) return Math.max(0, Math.min(127, Math.round(num)));
    return 60; // default C4
  }
  const name = match[1].toUpperCase();
  const octave = parseInt(match[2], 10);
  const semitones = {
    C: 0,
    "C#": 1,
    DB: 1,
    D: 2,
    "D#": 3,
    EB: 3,
    E: 4,
    F: 5,
    "F#": 6,
    GB: 6,
    G: 7,
    "G#": 8,
    AB: 8,
    A: 9,
    "A#": 10,
    BB: 10,
    B: 11,
  };
  const offset = semitones[name] ?? 0;
  return Math.max(0, Math.min(127, (octave + 1) * 12 + offset));
}
