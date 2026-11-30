import test from "node:test";
import assert from "node:assert/strict";
import { calculateTrackReorderIndex } from "./calculate-track-reorder-index.js";

test("calculateTrackReorderIndex", () => {
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 0,
      deltaY: 100,
      totalTracks: 1,
    }),
    0,
  );
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 1,
      deltaY: 50,
      rowHeight: 48,
      totalTracks: 4,
    }),
    2,
  );
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 1,
      deltaY: 50,
      rowHeight: 0,
      totalTracks: 4,
    }),
    1,
  );
});
