/**
 * Parameter schema for the `cubed` 303-style acid bass synthesizer.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const CUBED_SCHEMA = Object.freeze({
  waveform: {
    default: "sawtooth",
    type: "enum",
    values: ["sawtooth", "square"],
  },
  tuning: { default: 0, min: -1200, max: 1200, step: 1, unit: "cents" },
  cutoff: {
    default: 450,
    min: 40,
    max: 10000,
    step: 10,
    unit: "Hz",
    scaling: "exponential",
  },
  resonance: { default: 8.0, min: 0.5, max: 25.0, step: 0.5, unit: "Q" },
  envMod: { default: 2400, min: 0, max: 8000, step: 50, unit: "Hz" },
  decay: { default: 0.25, min: 0.05, max: 2.0, step: 0.01, unit: "s" },
  accent: { default: 1.3, min: 1.0, max: 2.5, step: 0.1, unit: "x" },
});
