/**
 * Parameter schema for the `noise-pad` textured noise pad synthesizer.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const NOISE_PAD_SCHEMA = Object.freeze({
  preset: {
    default: "air_pad",
    type: "enum",
    values: ["air_pad", "vinyl_hiss_pad", "dark_wind", "cinematic_haze"],
  },
  attack: { default: 0.6, min: 0.05, max: 3.0, step: 0.05, unit: "s" },
  decay: { default: 0.6, min: 0.05, max: 3.0, step: 0.05, unit: "s" },
  sustain: { default: 0.7, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
  release: { default: 0.9, min: 0.1, max: 5.0, step: 0.1, unit: "s" },
  tone: { default: 0.4, min: 0.1, max: 1.0, step: 0.05, unit: "ratio" },
  texture: { default: 0.25, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
  width: { default: 0.9, min: 0.0, max: 1.5, step: 0.05, unit: "ratio" },
});
