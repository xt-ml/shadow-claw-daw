import test from "node:test";
import assert from "node:assert/strict";
import { calculateClipResize } from "./calculate-clip-resize.js";

test("calculateClipResize", () => {
  assert.deepEqual(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      startOffset: 0,
      deltaX: 25,
      laneWidth: 0,
      totalBeats: 16,
    }),
    { time: 2, duration: 4, offset: 0 },
  );
  assert.equal(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      deltaX: 25,
      laneWidth: 400,
      totalBeats: 16,
      edge: "right",
      snapMode: "grid",
    }).duration,
    5,
  );
  assert.equal(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      deltaX: 37,
      laneWidth: 400,
      totalBeats: 16,
      edge: "right",
      snapMode: "magnetic",
      snapThresholdPx: 2,
    }).duration,
    5.48,
  );
  assert.equal(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      deltaX: 25,
      laneWidth: 400,
      totalBeats: 16,
      edge: "left",
      snapMode: "grid",
    }).time,
    3,
  );
  assert.equal(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      deltaX: 37,
      laneWidth: 400,
      totalBeats: 16,
      edge: "left",
      snapMode: "magnetic",
      snapThresholdPx: 2,
    }).time,
    3.48,
  );
  assert.equal(
    calculateClipResize({
      startTime: 2,
      startDuration: 4,
      deltaX: 25,
      laneWidth: 400,
      totalBeats: 16,
      edge: "left",
      shiftKey: true,
    }).time,
    3,
  );
});
