import test from "node:test";
import assert from "node:assert/strict";
import { findNearestSpectrumBin } from "./find-nearest-spectrum-bin.js";

test("findNearestSpectrumBin handles empty, normal, and undefined entries", () => {
  assert.deepEqual(findNearestSpectrumBin(), {
    index: 0,
    freq: 0,
    db: -120,
    note: "--",
  });

  const match = findNearestSpectrumBin([100, 440, 880], [-40, -6, -20], 450);
  assert.equal(match.index, 1);
  assert.equal(match.freq, 440);
  assert.equal(match.db, -6);
  assert.ok(match.note.includes("A4"));

  const fallback = findNearestSpectrumBin([0], [undefined], 0);
  assert.equal(fallback.freq, 0);
  assert.equal(fallback.db, -120);
});
