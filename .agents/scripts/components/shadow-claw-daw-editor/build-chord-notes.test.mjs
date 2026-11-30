import test from "node:test";
import assert from "node:assert/strict";
import { buildChordNotes } from "./build-chord-notes.js";

test("buildChordNotes", () => {
  assert.deepEqual(buildChordNotes("nonexistent"), []);
  assert.ok(buildChordNotes("C:maj").length >= 3);
  assert.ok(
    buildChordNotes("A:min", {
      step: 4,
      durationSteps: 2,
      velocity: 0.7,
      octave: 4,
    }).length >= 3,
  );
});
