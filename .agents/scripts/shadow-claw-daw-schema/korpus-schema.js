/**
 * Parameter schema for the `korpus` physical-modeling resonator instrument.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const KORPUS_SCHEMA = Object.freeze({
  exciter: {
    default: "strike",
    type: "enum",
    values: ["strike", "breath", "bow", "pick", "wind"],
  },
  intensity: { default: 0.6, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
  materialA: {
    default: "marimba",
    type: "enum",
    values: ["marimba", "bell", "membrane", "plate", "wire"],
  },
  materialB: {
    default: "plate",
    type: "enum",
    values: ["bell", "plate", "wire", "membrane", "off"],
  },
  coupling: { default: 0.3, min: 0.0, max: 1.0, step: 0.05, unit: "ratio" },
  damping: { default: 0.5, min: 0.05, max: 1.0, step: 0.05, unit: "ratio" },
});
