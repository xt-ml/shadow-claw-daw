/**
 * Parameter schema for the `808` sub-bass synthesizer.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const SYNTH_808_SCHEMA = Object.freeze({
  preset: {
    default: "clean",
    type: "enum",
    values: ["clean", "dist", "growl", "grit"],
  },
  glide: { default: 0.05, min: 0.0, max: 0.5, step: 0.01, unit: "s" },
  drive: { default: 1.15, min: 0.5, max: 3.0, step: 0.05, unit: "x" },
  tone: { default: 0.6, min: 0.1, max: 1.0, step: 0.05, unit: "ratio" },
  decay: { default: 0.8, min: 0.1, max: 3.0, step: 0.05, unit: "s" },
});
