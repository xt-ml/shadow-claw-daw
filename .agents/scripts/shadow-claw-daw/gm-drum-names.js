/**
 * Maps core General MIDI drum MIDI note numbers to short canonical drum names.
 *
 * @type {Readonly<Record<number, string>>}
 */
export const GM_DRUM_NAMES = Object.freeze({
  36: "kick",
  38: "snare",
  39: "clap",
  42: "hat",
  46: "openhat",
});
