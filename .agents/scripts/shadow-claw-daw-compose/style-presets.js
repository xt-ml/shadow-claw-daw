/** @import { TimeSignature } from "../types.js" */

/**
 * @typedef {object} StylePreset
 * @property {string} feel
 * @property {number} defaultBpm
 * @property {TimeSignature} [signature]
 * @property {string} mode
 * @property {string} drumKit
 * @property {string} bassType
 * @property {number} swing
 * @property {boolean} [legato]
 */

/**
 * Built-in musical style preset definitions used by song composition helpers.
 *
 * @type {Readonly<Record<string, StylePreset>>}
 */
export const STYLE_PRESETS = Object.freeze({
  "straight-rock": {
    feel: "straight-rock",
    defaultBpm: 122,
    mode: "mixolydian",
    drumKit: "rock-kit",
    bassType: "rock-groove",
    swing: 0.0,
  },
  "blues-rock": {
    feel: "blues-rock",
    defaultBpm: 118,
    mode: "blues",
    drumKit: "rock-kit",
    bassType: "walking",
    swing: 0.12,
  },
  funk: {
    feel: "funk",
    defaultBpm: 108,
    mode: "dorian",
    drumKit: "funk-kit",
    bassType: "syncopated",
    swing: 0.15,
  },
  house: {
    feel: "four-on-floor",
    defaultBpm: 124,
    mode: "minor",
    drumKit: "house-kit",
    bassType: "offbeat",
    swing: 0.08,
  },
  trap: {
    feel: "trap",
    defaultBpm: 140,
    mode: "minor",
    drumKit: "trap-kit",
    bassType: "sub-808",
    swing: 0.0,
  },
  lofi: {
    feel: "lofi",
    defaultBpm: 84,
    mode: "dorian",
    drumKit: "lofi-kit",
    bassType: "laidback",
    swing: 0.22,
  },
  waltz: {
    feel: "waltz",
    defaultBpm: 96,
    signature: [3, 4],
    mode: "major",
    drumKit: "jazz-kit",
    bassType: "waltz",
    swing: 0.0,
  },
  ballad: {
    feel: "ballad",
    defaultBpm: 60,
    signature: [6, 8],
    mode: "major",
    drumKit: "jazz-kit",
    bassType: "legato",
    swing: 0.0,
    legato: true,
  },
  choral: {
    feel: "choral",
    defaultBpm: 56,
    signature: [4, 4],
    mode: "major",
    drumKit: "none",
    bassType: "legato",
    swing: 0.0,
    legato: true,
  },
  "jazz-swing": {
    feel: "jazz-swing",
    defaultBpm: 132,
    mode: "dorian",
    drumKit: "jazz-kit",
    bassType: "walking",
    swing: 0.3,
  },
  bossa: {
    feel: "bossa",
    defaultBpm: 120,
    mode: "major",
    drumKit: "jazz-kit",
    bassType: "bossa",
    swing: 0.0,
  },
  march: {
    feel: "march",
    defaultBpm: 112,
    signature: [2, 4],
    mode: "major",
    drumKit: "rock-kit",
    bassType: "march",
    swing: 0.0,
  },
});
