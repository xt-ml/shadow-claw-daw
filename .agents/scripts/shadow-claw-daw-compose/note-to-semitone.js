/**
 * Maps uppercase note names (including enharmonic sharps and flats) to semitone offsets (`0..11`).
 *
 * @type {Record<string, number>}
 */
export const NOTE_TO_SEMITONE = {
  C: 0,
  "B#": 0,
  "C#": 1,
  DB: 1,
  D: 2,
  "D#": 3,
  EB: 3,
  E: 4,
  FB: 4,
  F: 5,
  "E#": 5,
  "F#": 6,
  GB: 6,
  G: 7,
  "G#": 8,
  AB: 8,
  A: 9,
  "A#": 10,
  BB: 10,
  B: 11,
  CB: 11,
};
