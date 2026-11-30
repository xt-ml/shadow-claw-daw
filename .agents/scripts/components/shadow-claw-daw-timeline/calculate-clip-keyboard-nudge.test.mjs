import test from "node:test";
import assert from "node:assert/strict";
import { calculateClipKeyboardNudge } from "./calculate-clip-keyboard-nudge.js";

test("calculateClipKeyboardNudge", () => {
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "Home",
    }),
    { action: "move", time: 0 },
  );
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "End",
      totalBeats: 16,
    }),
    { action: "move", time: 14 },
  );
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "ArrowRight",
      altKey: true,
      shiftKey: true,
    }),
    { action: "resize", duration: 2.25 },
  );
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "ArrowLeft",
      altKey: true,
    }),
    { action: "resize", duration: 1 },
  );
  assert.equal(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "ArrowUp",
      altKey: true,
    }),
    null,
  );
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "ArrowRight",
    }),
    { action: "move", time: 5 },
  );
  assert.deepEqual(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "ArrowLeft",
    }),
    { action: "move", time: 3 },
  );
  assert.equal(
    calculateClipKeyboardNudge({
      currentBeat: 4,
      currentDuration: 2,
      key: "Escape",
    }),
    null,
  );
});
