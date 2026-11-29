import { CHORD_OPTIONS } from "./chord-options.js";

/**
 * @typedef {object} BuildChordNotesOptions
 * @property {number} [step]
 * @property {number} [durationSteps]
 * @property {number} [velocity]
 * @property {number} [octave]
 */

/**
 * @typedef {object} StepChordNote
 * @property {number} step
 * @property {number} pitch
 * @property {number} durationSteps
 * @property {number} velocity
 */

/**
 * Expands a chord template ID into step-based note objects for `write_notes`.
 *
 * @param {string} chordId
 * @param {BuildChordNotesOptions} [options]
 * @returns {StepChordNote[]}
 */
export function buildChordNotes(
  chordId,
  { step = 0, durationSteps = 4, velocity = 0.8, octave = 3 } = {},
) {
  const chord = CHORD_OPTIONS.find((c) => c.id === chordId);
  if (!chord) return [];
  const rootPitch = (octave + 1) * 12 + chord.semitone;
  return chord.intervals.map((interval) => ({
    step,
    pitch: rootPitch + interval,
    durationSteps,
    velocity,
  }));
}
