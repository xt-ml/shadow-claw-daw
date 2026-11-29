/** @import { MidiIoState } from "../../types.js" */

/**
 * Formats the transport MIDI status badge label and tooltip from MIDI I/O state.
 *
 * @param {Partial<MidiIoState> | null | undefined} [midiState={}]
 * @returns {{ label: string, title: string }}
 */
export function formatMidiStatusBadge(midiState = {}) {
  const status = midiState?.status || "idle";
  const inputs = Array.isArray(midiState?.inputs) ? midiState.inputs : [];
  if (status === "ready") {
    return {
      label: `MIDI (${inputs.length})`,
      title: `Web MIDI ready (${inputs.length} input${inputs.length === 1 ? "" : "s"})`,
    };
  }
  if (status === "unsupported" || status === "denied") {
    return {
      label: "MIDI (Keys)",
      title:
        status === "denied"
          ? "MIDI permission denied — using Software MIDI Keyboard"
          : "Web MIDI unavailable — using Software MIDI Keyboard",
    };
  }
  return {
    label: "MIDI (--)",
    title: "Click to connect Web MIDI devices",
  };
}
