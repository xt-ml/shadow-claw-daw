import test from "node:test";
import assert from "node:assert/strict";
import { calculateClipDragPosition } from "./calculate-clip-drag-position.js";

test("calculateClipDragPosition", () => {
  assert.equal(
    calculateClipDragPosition({ startBeat: 2, laneWidth: 0, totalBeats: 16 }),
    2,
  );
  assert.equal(
    calculateClipDragPosition({
      startBeat: 1,
      deltaX: 50,
      laneWidth: 400,
      totalBeats: 16,
      snapMode: "grid",
    }),
    3,
  );
  assert.equal(
    calculateClipDragPosition({
      startBeat: 1,
      deltaX: 37,
      laneWidth: 400,
      totalBeats: 16,
      snapMode: "magnetic",
      snapThresholdPx: 2,
    }),
    2.48,
  );
  assert.equal(
    calculateClipDragPosition({
      startBeat: 1,
      deltaX: 26,
      laneWidth: 400,
      totalBeats: 16,
      snapMode: "magnetic",
      snapThresholdPx: 10,
    }),
    2,
  );
  assert.equal(
    calculateClipDragPosition({
      startBeat: 1,
      deltaX: 37,
      laneWidth: 400,
      totalBeats: 16,
      shiftKey: true,
    }),
    2.48,
  );
});
