/**
 * @typedef {object} AutomatableParamSpec
 * @property {"track" | "synth"} scope
 * @property {number} default
 * @property {number} min
 * @property {number} max
 * @property {string} unit
 * @property {string} label
 */

/**
 * Parameters exposed to timeline automation lanes and MIDI Learn.
 *
 * @type {Readonly<Record<string, Readonly<AutomatableParamSpec>>>}
 */
export const AUTOMATABLE_PARAMS = Object.freeze({
  volume: Object.freeze({
    scope: "track",
    default: 0.8,
    min: 0.0,
    max: 1.5,
    unit: "linear",
    label: "Volume",
  }),
  pan: Object.freeze({
    scope: "track",
    default: 0.0,
    min: -1.0,
    max: 1.0,
    unit: "pan",
    label: "Pan",
  }),
  cutoff: Object.freeze({
    scope: "synth",
    default: 1200,
    min: 20,
    max: 20000,
    unit: "Hz",
    label: "Cutoff",
  }),
  resonance: Object.freeze({
    scope: "synth",
    default: 2.0,
    min: 0.1,
    max: 30.0,
    unit: "Q",
    label: "Resonance",
  }),
});
