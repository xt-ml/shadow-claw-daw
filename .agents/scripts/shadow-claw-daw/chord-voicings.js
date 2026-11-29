/**
 * Chord Voicings (semitone intervals above root note).
 *
 * @type {Readonly<Record<string, number[]>>}
 */
export const CHORD_VOICINGS = Object.freeze({
  octave: [0, 12],
  power: [0, 7, 12],
  triad: [0, 4, 7],
  major: [0, 4, 7],
  minor: [0, 3, 7],
  "7th": [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
});
