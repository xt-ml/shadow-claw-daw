/** @import { DawEngineState, DawProject, MidiIoState } from "../../types.js" */

/**
 * @typedef {object} FormattedTelemetryStatus
 * @property {string} audioText
 * @property {string} audioStatus
 * @property {string} projectSummary
 * @property {string} bounceSummary
 * @property {string} midiSummary
 * @property {string} errorText
 */

/**
 * Formats engine, project, and MIDI state into status-bar telemetry strings.
 *
 * @param {Partial<DawEngineState> & { lastError?: string | { title?: string, message?: string } | null }} [state]
 * @param {Partial<DawProject>} [project]
 * @param {(Partial<MidiIoState> & { midiStatus?: string, midiInputCount?: number }) | null} [midiState]
 * @returns {FormattedTelemetryStatus}
 */
export function formatTelemetryStatus(
  state = {},
  project = {},
  midiState = null,
) {
  const audio = state.audio || "suspended";
  const name = project.name || "Untitled";
  const bpm = project.bpm || 120;
  const tracksCount = Array.isArray(project.tracks) ? project.tracks.length : 0;
  const bounceInfo = state.lastBounce
    ? `Bounce: ${state.lastBounce.durationSec.toFixed(1)}s (${state.lastBounce.peakDb.toFixed(1)} dB)`
    : "No Bounces";
  const mStatus = midiState?.midiStatus || midiState?.status || "idle";
  const mCount =
    midiState?.midiInputCount ??
    (Array.isArray(midiState?.inputs) ? midiState.inputs.length : 0);
  const midiSummary =
    mStatus === "ready"
      ? `MIDI: ${mCount} in`
      : mStatus === "unsupported" || mStatus === "denied"
        ? "MIDI: Keys"
        : "MIDI: --";
  const errorText = state.lastError
    ? typeof state.lastError === "string"
      ? state.lastError
      : `${state.lastError.title || "Error"}: ${state.lastError.message || "Unexpected error"}`
    : "";
  return {
    audioText: `Audio: ${audio}`,
    audioStatus: audio,
    projectSummary: `${name} · ${bpm} BPM · ${tracksCount} Tracks`,
    bounceSummary: bounceInfo,
    midiSummary,
    errorText,
  };
}
