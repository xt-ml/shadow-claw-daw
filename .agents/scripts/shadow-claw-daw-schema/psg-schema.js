/**
 * Parameter schema for the `psg` 8-bit chiptune programmable sound generator.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const PSG_SCHEMA = Object.freeze({
  mode: {
    default: "ym",
    type: "enum",
    values: ["ym", "ay", "noise", "mix"],
  },
  duty: { default: 0.5, min: 0.125, max: 0.875, step: 0.125, unit: "ratio" },
  noisePeriod: { default: 16, min: 1, max: 31, step: 1, unit: "" },
  tune: { default: 0, min: -24, max: 24, step: 1, unit: "st" },
  arpSteps: { default: 0, min: 0, max: 12, step: 1, unit: "st" },
  attack: { default: 0.005, min: 0.002, max: 1.0, step: 0.005, unit: "s" },
  decay: { default: 0.25, min: 0.02, max: 2.0, step: 0.01, unit: "s" },
  sustain: { default: 0.6, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
  release: { default: 0.2, min: 0.01, max: 3.0, step: 0.01, unit: "s" },
});
