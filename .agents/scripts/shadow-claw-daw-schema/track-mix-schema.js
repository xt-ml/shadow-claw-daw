/**
 * Parameter schema for per-track mixer controls (volume, pan, mute, solo).
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const TRACK_MIX_SCHEMA = Object.freeze({
  volume: { default: 0.8, min: 0.0, max: 1.5, step: 0.01, unit: "linear" },
  pan: { default: 0.0, min: -1.0, max: 1.0, step: 0.02, unit: "pan" },
  mute: { default: false, type: "boolean" },
  solo: { default: false, type: "boolean" },
});
