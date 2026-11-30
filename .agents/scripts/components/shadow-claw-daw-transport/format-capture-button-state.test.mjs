import test from "node:test";
import assert from "node:assert/strict";
import { formatCaptureButtonState } from "./format-capture-button-state.js";

test("formatCaptureButtonState", () => {
  assert.equal(
    formatCaptureButtonState(0, 1).title.includes("1 MIDI note "),
    true,
  );
  assert.equal(
    formatCaptureButtonState(0, 3).title.includes("3 MIDI notes"),
    true,
  );
  assert.equal(
    formatCaptureButtonState(1, 0).title.includes(
      "1 recently played MIDI note ",
    ),
    true,
  );
  assert.equal(
    formatCaptureButtonState(5, 0).title.includes(
      "5 recently played MIDI notes",
    ),
    true,
  );
  assert.equal(formatCaptureButtonState(0, 0).active, false);
});
