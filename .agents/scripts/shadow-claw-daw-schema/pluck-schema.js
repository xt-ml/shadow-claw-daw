/**
 * Parameter schema for the `pluck` Karplus-Strong physical-modeling string instrument.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const PLUCK_SCHEMA = Object.freeze({
  preset: {
    default: "guitarish",
    type: "enum",
    values: ["guitarish", "koto_dark", "short_bell", "dark_pluck"],
  },
  tone: { default: 0.65, min: 0.1, max: 1.0, step: 0.05, unit: "ratio" },
  decay: { default: 0.4, min: 0.05, max: 1.0, step: 0.05, unit: "s" },
  drive: { default: 1.1, min: 0.5, max: 3.0, step: 0.1, unit: "x" },
  width: { default: 0.75, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
});
