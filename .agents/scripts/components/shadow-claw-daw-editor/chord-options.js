/**
 * @typedef {object} ChordOptionEntry
 * @property {string} id
 * @property {string} label
 * @property {"major" | "minor"} quality
 * @property {number} semitone
 * @property {readonly number[]} intervals
 */

/** @type {Array<{ name: string, semitone: number }>} */
const CHORD_ROOTS = [
  { name: "C", semitone: 0 },
  { name: "C#", semitone: 1 },
  { name: "D", semitone: 2 },
  { name: "D#", semitone: 3 },
  { name: "E", semitone: 4 },
  { name: "F", semitone: 5 },
  { name: "F#", semitone: 6 },
  { name: "G", semitone: 7 },
  { name: "G#", semitone: 8 },
  { name: "A", semitone: 9 },
  { name: "A#", semitone: 10 },
  { name: "B", semitone: 11 },
];

/**
 * Frozen catalog of all 12 major and 12 minor chord templates for the piano roll chord selector.
 *
 * @type {readonly ChordOptionEntry[]}
 */
export const CHORD_OPTIONS = Object.freeze([
  ...CHORD_ROOTS.map((r) =>
    Object.freeze({
      id: `${r.name}:maj`,
      label: `${r.name} Major`,
      quality: "major",
      semitone: r.semitone,
      intervals: Object.freeze([0, 4, 7]),
    }),
  ),
  ...CHORD_ROOTS.map((r) =>
    Object.freeze({
      id: `${r.name}:min`,
      label: `${r.name} Minor`,
      quality: "minor",
      semitone: r.semitone,
      intervals: Object.freeze([0, 3, 7]),
    }),
  ),
]);
