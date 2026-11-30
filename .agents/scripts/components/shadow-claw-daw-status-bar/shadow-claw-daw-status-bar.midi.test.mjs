import test from "node:test";
import assert from "node:assert/strict";
import { formatTelemetryStatus } from "./format-telemetry-status.js";

test("shadow-claw-daw-status-bar: formatTelemetryStatus includes MIDI status when provided", () => {
  const res = formatTelemetryStatus(
    { playing: false, audio: "running", bar: 1, beat: 1, bpm: 120 },
    { name: "Demo", bpm: 120, tracks: [] },
    { midiStatus: "ready", midiInputCount: 2 },
  );
  assert.match(res.midiSummary, /MIDI:\s*2\s*in/i);

  const unsupported = formatTelemetryStatus(
    { playing: false, audio: "running", bar: 1, beat: 1, bpm: 120 },
    { name: "Demo", bpm: 120, tracks: [] },
    { midiStatus: "unsupported", midiInputCount: 0 },
  );
  assert.match(unsupported.midiSummary, /MIDI:\s*Keys/i);
});
