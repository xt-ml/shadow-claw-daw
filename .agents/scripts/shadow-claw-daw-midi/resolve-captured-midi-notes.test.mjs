import test from "node:test";
import assert from "node:assert/strict";
import { resolveCapturedMidiNotes } from "./resolve-captured-midi-notes.js";

test("resolveCapturedMidiNotes", () => {
  assert.deepEqual(resolveCapturedMidiNotes([]), []);
  assert.deepEqual(resolveCapturedMidiNotes([{ type: "off", pitch: 60 }]), []);

  // Stopped mode with segment anchor changes, orphan off, null event, held note truncation
  const stoppedNotes = resolveCapturedMidiNotes(
    [
      { type: "off", pitch: 60, timeMs: 0 },
      { type: "on", pitch: 60, velocity: 0.9, timeMs: 1000, ppqn: 0 },
      null,
      { type: "off", pitch: 60, timeMs: 1500 },
      { type: "on", pitch: 64, velocity: 0.7, timestampMs: 2000, ppqn: 960 },
    ],
    { mode: "stopped", bpm: 120, commitTimeMs: 2500 },
  );
  assert.equal(stoppedNotes.length, 2);
  assert.equal(stoppedNotes[0].position, 0);
  assert.equal(stoppedNotes[1].position, 960);

  // Playing mode with held note truncated at commitPpqn
  const playingNotes = resolveCapturedMidiNotes(
    [
      { type: "on", pitch: 62, ppqn: 480 },
      { type: "off", pitch: 62, ppqn: 720 },
      { type: "on", pitch: 65, ppqn: 720 },
    ],
    { mode: "playing", bpm: 120, commitPpqn: 960 },
  );
  assert.equal(playingNotes.length, 2);
  assert.equal(playingNotes[1].duration, 240);
});
