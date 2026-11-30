import test from "node:test";
import assert from "node:assert/strict";
import { midiToProject } from "./midi-to-project.js";

test("midiToProject with no notes", () => {
  // Empty-notes MIDI -> midiToProject starter fallback
  const emptySmf = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54,
    0x72, 0x6b, 0, 0, 0, 4, 0x00, 0xff, 0x2f, 0x00,
  ]);
  const emptyProj = midiToProject(emptySmf);
  assert.equal(emptyProj.bpm, 120);
});
