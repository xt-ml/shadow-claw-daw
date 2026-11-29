/**
 * Semitone interval offsets from the chord root keyed by chord quality suffix.
 *
 * @type {Record<string, number[]>}
 */
export const CHORD_INTERVALS = {
  major: [0, 4, 7],
  "": [0, 4, 7],
  5: [0, 7], // power chord
  m: [0, 3, 7],
  min: [0, 3, 7],
  minor: [0, 3, 7],
  6: [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  7: [0, 4, 7, 10], // dominant 7
  dom7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  min7: [0, 3, 7, 10],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  aug: [0, 4, 8],
  aug7: [0, 4, 8, 10],
  sus4: [0, 5, 7],
  "7sus4": [0, 5, 7, 10],
  sus2: [0, 2, 7],
  add2: [0, 2, 4, 7],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  9: [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  11: [0, 4, 7, 10, 14, 17],
  13: [0, 4, 7, 10, 14, 21],
};
