/** @import { TimeSignature } from "../types.js" */

/**
 * @typedef {object} GenreTemplate
 * @property {number} bpm
 * @property {TimeSignature} signature
 * @property {number} lengthBars
 * @property {number} swing
 */

/**
 * Starter tempo, time signature, length, and swing settings keyed by genre name.
 *
 * @type {Readonly<Record<string, GenreTemplate>>}
 */
export const GENRE_TEMPLATES = Object.freeze({
  "techno-bass": {
    bpm: 132,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0,
  },
  pop: {
    bpm: 118,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0.08,
  },
  house: {
    bpm: 124,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0.15,
  },
  trap: {
    bpm: 140,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0,
  },
  synthwave: {
    bpm: 110,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0,
  },
  acid: {
    bpm: 135,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0,
  },
  ambient: {
    bpm: 75,
    signature: [4, 4],
    lengthBars: 2,
    swing: 0,
  },
});
