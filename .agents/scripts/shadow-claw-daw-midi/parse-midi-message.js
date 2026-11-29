import { CONTROL_TYPE } from "./control-type.js";

/**
 * @typedef {object} ParsedMidiMessage
 * @property {"ignore" | "clock" | "start" | "continue" | "stop" | "song-position" | "note-on" | "note-off" | "cc" | "pitch-bend" | "program-change" | "channel-aftertouch" | "poly-aftertouch"} type
 * @property {number} [channel]
 * @property {number} [pitch]
 * @property {number} [velocity]
 * @property {number} [controller]
 * @property {number} [value]
 * @property {number} [normalized]
 * @property {number} [program]
 * @property {number} [midiBeats]
 */

/**
 * Parses a raw Web MIDI MIDIMessageEvent.data Uint8Array into a structured event.
 * Safely handles NoteOn vel=0 -> NoteOff, PitchBend 14-bit centering, CC, and Real-Time.
 *
 * @param {Uint8Array | number[] | null | undefined} data - Raw MIDI message bytes
 * @returns {ParsedMidiMessage} Structured MIDI event object
 */
export function parseMidiMessage(data) {
  if (!data || typeof data.length !== "number" || data.length === 0) {
    return { type: "ignore" };
  }

  const status = data[0] & 0xff;

  // System Real-Time (1-byte messages)
  if (status === 0xf8) return { type: "clock" };
  if (status === 0xfa) return { type: "start" };
  if (status === 0xfb) return { type: "continue" };
  if (status === 0xfc) return { type: "stop" };

  // Song Position Pointer (3-byte: 0xF2, LSB, MSB)
  if (status === 0xf2) {
    if (data.length < 3) return { type: "ignore" };
    const lsb = data[1] & 0x7f;
    const msb = data[2] & 0x7f;
    return { type: "song-position", midiBeats: lsb | (msb << 7) };
  }

  // SysEx and other system common messages are ignored
  if (status >= 0xf0) {
    return { type: "ignore" };
  }

  const command = status & 0xf0;
  const channel = status & 0x0f;

  if (command === CONTROL_TYPE.NOTE_ON) {
    if (data.length < 3) return { type: "ignore" };
    const pitch = data[1] & 0x7f;
    const velByte = data[2] & 0x7f;
    if (velByte === 0) {
      return { type: "note-off", channel, pitch, velocity: 0 };
    }
    return {
      type: "note-on",
      channel,
      pitch,
      velocity: velByte / 127,
    };
  }

  if (command === CONTROL_TYPE.NOTE_OFF) {
    if (data.length < 3) return { type: "ignore" };
    const pitch = data[1] & 0x7f;
    const velByte = data[2] & 0x7f;
    return {
      type: "note-off",
      channel,
      pitch,
      velocity: velByte / 127,
    };
  }

  if (command === CONTROL_TYPE.CONTROLLER) {
    if (data.length < 3) return { type: "ignore" };
    const controller = data[1] & 0x7f;
    const value = data[2] & 0x7f;
    return {
      type: "cc",
      channel,
      controller,
      value,
      normalized: value / 127,
    };
  }

  if (command === CONTROL_TYPE.PITCH_BEND) {
    if (data.length < 3) return { type: "ignore" };
    const lsb = data[1] & 0x7f;
    const msb = data[2] & 0x7f;
    const raw14 = lsb | (msb << 7);
    const value = raw14 <= 8192 ? raw14 / 8192 - 1 : (raw14 - 8192) / 8191;
    return {
      type: "pitch-bend",
      channel,
      value: Math.max(-1, Math.min(1, value)),
    };
  }

  if (command === CONTROL_TYPE.PROGRAM_CHANGE) {
    if (data.length < 2) return { type: "ignore" };
    return {
      type: "program-change",
      channel,
      program: data[1] & 0x7f,
    };
  }

  if (command === CONTROL_TYPE.CHANNEL_AFTERTOUCH) {
    if (data.length < 2) return { type: "ignore" };
    const value = data[1] & 0x7f;
    return {
      type: "channel-aftertouch",
      channel,
      value,
      normalized: value / 127,
    };
  }

  if (command === CONTROL_TYPE.AFTERTOUCH) {
    if (data.length < 3) return { type: "ignore" };
    const pitch = data[1] & 0x7f;
    const value = data[2] & 0x7f;
    return {
      type: "poly-aftertouch",
      channel,
      pitch,
      value,
      normalized: value / 127,
    };
  }

  return { type: "ignore" };
}
