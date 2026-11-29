/**
 * Parameter schema for the `nano` sample-style percussion/SFX synthesizer.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const NANO_SCHEMA = Object.freeze({
  samplePreset: {
    default: "none",
    type: "enum",
    values: [
      "none",
      "dj-airhorn",
      "reggae-siren",
      "sub-drop",
      "white-noise-riser",
      "laser-zap",
    ],
  },
  rootKey: { default: 60, min: 0, max: 127, step: 1, unit: "key" },
  monophonic: { default: false, type: "boolean" },
  pitchEnvAmount: { default: 0, min: -24, max: 24, step: 0.1, unit: "st" },
  pitchAttack: { default: 0.025, min: 0.001, max: 1.0, step: 0.005, unit: "s" },
  pitchReleaseDrop: { default: 0, min: -24, max: 24, step: 0.1, unit: "st" },
  highpassCutoff: {
    default: 20,
    min: 20,
    max: 8000,
    step: 1,
    unit: "Hz",
    scaling: "exponential",
  },
  formantFreq: { default: 2100, min: 300, max: 6000, step: 10, unit: "Hz" },
  cutoff: {
    default: 18000,
    min: 20,
    max: 20000,
    step: 1,
    unit: "Hz",
    scaling: "exponential",
  },
  resonance: { default: 1.0, min: 0.1, max: 25.0, step: 0.1, unit: "Q" },
  drive: { default: 0.0, min: 0.0, max: 1.5, step: 0.01, unit: "ratio" },
  attack: { default: 0.005, min: 0.001, max: 2.0, step: 0.005, unit: "s" },
  release: { default: 0.2, min: 0.01, max: 5.0, step: 0.01, unit: "s" },
  loop: { default: false, type: "boolean" },
  reverse: { default: false, type: "boolean" },
});
