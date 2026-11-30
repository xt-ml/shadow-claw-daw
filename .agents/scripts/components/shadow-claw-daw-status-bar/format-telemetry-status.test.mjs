import test from "node:test";
import assert from "node:assert/strict";
import { formatTelemetryStatus } from "./format-telemetry-status.js";

test("formatTelemetryStatus covers all audio, bounce, MIDI, and error branches", () => {
  const empty = formatTelemetryStatus();
  assert.equal(empty.audioText, "Audio: suspended");
  assert.equal(empty.projectSummary, "Untitled · 120 BPM · 0 Tracks");
  assert.equal(empty.bounceSummary, "No Bounces");
  assert.equal(empty.midiSummary, "MIDI: --");
  assert.equal(empty.errorText, "");

  const ready = formatTelemetryStatus(
    {
      audio: "running",
      lastBounce: { durationSec: 4.25, peakDb: -1.5 },
      lastError: "Engine overload",
    },
    { name: "Demo", bpm: 128, tracks: [{}, {}] },
    { midiStatus: "ready", midiInputCount: 3 },
  );
  assert.equal(ready.audioText, "Audio: running");
  assert.equal(ready.projectSummary, "Demo · 128 BPM · 2 Tracks");
  assert.equal(ready.bounceSummary, "Bounce: 4.3s (-1.5 dB)");
  assert.equal(ready.midiSummary, "MIDI: 3 in");
  assert.equal(ready.errorText, "Engine overload");

  const midiUnsupported = formatTelemetryStatus(
    { lastError: { title: "MIDI", message: "No access" } },
    { tracks: "not-array" },
    { status: "unsupported", inputs: [{ id: "1" }] },
  );
  assert.equal(midiUnsupported.midiSummary, "MIDI: Keys");
  assert.equal(midiUnsupported.errorText, "MIDI: No access");

  const midiDenied = formatTelemetryStatus(
    { lastError: {} },
    {},
    { status: "denied" },
  );
  assert.equal(midiDenied.midiSummary, "MIDI: Keys");
  assert.equal(midiDenied.errorText, "Error: Unexpected error");

  const midiReadyFromInputs = formatTelemetryStatus(
    {},
    {},
    { status: "ready", inputs: [{}, {}] },
  );
  assert.equal(midiReadyFromInputs.midiSummary, "MIDI: 2 in");
});
