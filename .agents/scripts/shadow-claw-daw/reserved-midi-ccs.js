/**
 * Standard MIDI Control Change (CC) numbers reserved for built-in synth/transport behavior.
 *
 * @type {Readonly<Record<number, string>>}
 */
export const RESERVED_MIDI_CCS = Object.freeze({
  64: "Sustain Pedal",
  120: "All Sound Off",
  123: "All Notes Off",
});
