import { MAX_BPM } from "./max-bpm.js";
import { MIN_BPM } from "./min-bpm.js";

/**
 * Parameter schema for transport-level settings (BPM, swing, pattern length).
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const TRANSPORT_SCHEMA = Object.freeze({
  bpm: { default: 120, min: MIN_BPM, max: MAX_BPM, step: 1, unit: "bpm" },
  swing: { default: 0, min: 0.0, max: 0.5, step: 0.01, unit: "ratio" },
  lengthBars: { default: 1, min: 1, max: 512, step: 1, unit: "bars" },
});
