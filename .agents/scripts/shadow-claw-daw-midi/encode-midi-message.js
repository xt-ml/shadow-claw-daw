/** @import { MidiMessage } from "../types.js" */
import { CONTROL_TYPE } from "./control-type.js";

/**
 * @typedef {Partial<MidiMessage> & {
 *   type: string,
 *   pitch?: number,
 *   normalized?: number,
 * }} MidiEncodeMessage
 */

/**
 * Encodes a structured MIDI event into a Uint8Array suitable for MIDIOutput.send().
 *
 * @param {MidiEncodeMessage | null | undefined} msg - Structured MIDI event descriptor
 * @returns {Uint8Array} Encoded MIDI bytes (empty if message is unrecognized)
 */
export function encodeMidiMessage(msg) {
  if (!msg || typeof msg !== "object") return new Uint8Array(0);
  const ch = Math.max(0, Math.min(15, Math.floor(msg.channel ?? 0)));

  switch (msg.type) {
    case "note-on": {
      const pitch = Math.max(0, Math.min(127, Math.round(msg.pitch ?? 60)));
      const rawVel = msg.velocity ?? 0.8;
      const velByte =
        rawVel <= 1
          ? Math.max(1, Math.min(127, Math.round(rawVel * 127)))
          : Math.max(1, Math.min(127, Math.round(rawVel)));
      return new Uint8Array([CONTROL_TYPE.NOTE_ON | ch, pitch, velByte]);
    }
    case "note-off": {
      const pitch = Math.max(0, Math.min(127, Math.round(msg.pitch ?? 60)));
      return new Uint8Array([CONTROL_TYPE.NOTE_OFF | ch, pitch, 0]);
    }
    case "cc": {
      const controller = Math.max(
        0,
        Math.min(127, Math.round(msg.controller ?? 0)),
      );
      const val =
        msg.value !== undefined
          ? Math.max(0, Math.min(127, Math.round(msg.value)))
          : Math.max(0, Math.min(127, Math.round((msg.normalized ?? 0) * 127)));
      return new Uint8Array([CONTROL_TYPE.CONTROLLER | ch, controller, val]);
    }
    case "pitch-bend": {
      const norm = Math.max(-1, Math.min(1, Number(msg.value ?? 0)));
      const raw14 =
        norm <= 0
          ? Math.round((norm + 1) * 8192)
          : Math.round(8192 + norm * 8191);
      const clamped = Math.max(0, Math.min(16383, raw14));
      return new Uint8Array([
        CONTROL_TYPE.PITCH_BEND | ch,
        clamped & 0x7f,
        (clamped >> 7) & 0x7f,
      ]);
    }
    case "clock":
      return new Uint8Array([0xf8]);
    case "start":
      return new Uint8Array([0xfa]);
    case "continue":
      return new Uint8Array([0xfb]);
    case "stop":
      return new Uint8Array([0xfc]);
    default:
      return new Uint8Array(0);
  }
}
