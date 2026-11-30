import test from "node:test";
import assert from "node:assert/strict";
import { validateProject } from "./validate-project.js";

test("validateProject edge cases", () => {
  assert.equal(validateProject(null).valid, false);
  const bad = validateProject({
    bpm: 999,
    signature: [4],
    lengthBars: 999,
    swing: 0.9,
    loop: null,
    labels: "nope",
    tracks: "nope",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 6);
});
