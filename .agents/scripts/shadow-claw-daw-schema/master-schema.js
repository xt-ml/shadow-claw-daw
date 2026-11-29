/**
 * Parameter schema for the master bus.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const MASTER_SCHEMA = Object.freeze({
  volume: { default: 0.8, min: 0.0, max: 1.0, step: 0.01, unit: "linear" },
});
