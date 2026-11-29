/**
 * Parameter schema for the `neon` phase-distortion synthesizer.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const NEON_SCHEMA = Object.freeze({
  mode: {
    default: "normal",
    type: "enum",
    values: ["normal", "ring", "noise"],
  },
  wave1: {
    default: "resonant-saw",
    type: "enum",
    values: ["saw", "square", "resonant-saw", "resonant-tri"],
  },
  wave2: {
    default: "saw",
    type: "enum",
    values: ["saw", "square", "pulse", "sine"],
  },
  dcw: { default: 0.5, min: 0.0, max: 1.0, step: 0.01, unit: "ratio" },
  detune: { default: 8, min: -1200, max: 1200, step: 1, unit: "cents" },
  attack: { default: 0.02, min: 0.005, max: 2.0, step: 0.01, unit: "s" },
  release: { default: 0.25, min: 0.02, max: 4.0, step: 0.01, unit: "s" },
});
