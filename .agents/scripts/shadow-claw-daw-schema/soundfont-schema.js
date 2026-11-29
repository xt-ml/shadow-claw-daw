/**
 * Parameter schema for the `soundfont` SF2 sample-bank instrument.
 *
 * @type {Readonly<Record<string, Record<string, any>>>}
 */
export const SOUNDFONT_SCHEMA = Object.freeze({
  soundfont: { default: "", type: "string" },
  bank: { default: 0, min: 0, max: 128, step: 1, unit: "bank" },
  program: { default: 0, min: 0, max: 127, step: 1, unit: "program" },
  channel: { default: 0, min: 0, max: 15, step: 1, unit: "channel" },
});
