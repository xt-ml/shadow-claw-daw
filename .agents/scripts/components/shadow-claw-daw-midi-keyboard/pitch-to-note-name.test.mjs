import test from "node:test";
import assert from "node:assert/strict";
import { pitchToNoteName } from "./pitch-to-note-name.js";

test("pitchToNoteName", () => {
  assert.equal(pitchToNoteName(60), "C4");
  assert.equal(pitchToNoteName("bad"), "C-1");
  assert.equal(pitchToNoteName(200), "G9");
});
