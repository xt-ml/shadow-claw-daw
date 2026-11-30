import test from "node:test";
import assert from "node:assert/strict";
import { transformLiveMidiNote } from "./transform-live-midi-note.js";

test("transformLiveMidiNote", () => {
  // transformLiveMidiNote
  assert.deepEqual(transformLiveMidiNote({}, null), []);
  assert.deepEqual(
    transformLiveMidiNote(
      { midiFx: [null, { type: "notefilter", minPitch: 60, maxPitch: 72 }] },
      { pitch: 48, velocity: 0.8 },
    ),
    [],
  );
  const transformed = transformLiveMidiNote(
    {
      midiFx: [
        { type: "filter", minPitch: 40, maxPitch: 90 },
        { type: "pitch", semitones: 2, octaves: 1 },
        { type: "velocity", drive: 0.5 },
      ],
    },
    { pitch: 60, velocity: 0.6 },
  );
  assert.equal(transformed[0].pitch, 74);
  assert.ok(transformed[0].velocity > 0.6);
});
