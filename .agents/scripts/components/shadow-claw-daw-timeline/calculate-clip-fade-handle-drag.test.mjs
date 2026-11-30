import test from "node:test";
import assert from "node:assert/strict";
import { calculateClipFadeHandleDrag } from "./calculate-clip-fade-handle-drag.js";

test("calculateClipFadeHandleDrag", () => {
  assert.equal(calculateClipFadeHandleDrag({}), 0);
  assert.equal(
    calculateClipFadeHandleDrag({
      edge: "fade-in",
      deltaX: 50,
      clipWidthPx: 200,
      clipDurSec: 4,
      shiftKey: true,
    }),
    1,
  );
  assert.equal(
    calculateClipFadeHandleDrag({
      edge: "fade-out",
      deltaX: -50,
      clipWidthPx: 200,
      clipDurSec: 4,
      currentFadeSec: 0.5,
      otherFadeSec: 1,
    }),
    1.5,
  );
  assert.equal(
    calculateClipFadeHandleDrag({
      edge: "fade-in",
      deltaX: 50,
      clipWidthPx: 0,
      clipDurSec: 0,
    }),
    0,
  );
});
