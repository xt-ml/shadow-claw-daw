import test from "node:test";
import assert from "node:assert/strict";
import { formatRecordingErrorDialog } from "./format-recording-error-dialog.js";

test("formatRecordingErrorDialog", () => {
  assert.ok(
    formatRecordingErrorDialog({ name: "NotFoundError", message: "none" }, "")
      .title === "Audio Error",
  );
  assert.ok(
    formatRecordingErrorDialog({
      name: "DevicesNotFoundError",
      message: "none",
    }).hint.includes("microphone"),
  );
  assert.ok(
    formatRecordingErrorDialog(
      new Error("no microphone available"),
    ).hint.includes("microphone"),
  );
  assert.ok(
    formatRecordingErrorDialog({ name: "NotAllowedError" }).hint.includes(
      "address bar",
    ),
  );
  assert.ok(
    formatRecordingErrorDialog({ name: "PermissionDeniedError" }).hint.includes(
      "address bar",
    ),
  );
  assert.ok(
    formatRecordingErrorDialog({ name: "NotReadableError" }).hint.includes(
      "Close other",
    ),
  );
  assert.ok(
    formatRecordingErrorDialog({ name: "TrackStartError" }).hint.includes(
      "Close other",
    ),
  );
  assert.equal(
    formatRecordingErrorDialog("plain string error", "MIDI").hint,
    "",
  );
});
