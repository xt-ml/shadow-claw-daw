import test from "node:test";
import assert from "node:assert/strict";
import { formatUserError } from "./format-user-error.js";

test("engine helpers: formatUserError maps all DOMException names, regexes, and context prefixes", () => {
  assert.match(formatUserError({ name: "NotFoundError" }), /No microphone/);
  assert.match(
    formatUserError({ name: "DevicesNotFoundError" }),
    /No microphone/,
  );
  assert.match(
    formatUserError(new Error("Requested device not found")),
    /No microphone/,
  );

  assert.match(
    formatUserError({ name: "NotAllowedError" }),
    /permission was denied/,
  );
  assert.match(
    formatUserError({ name: "PermissionDeniedError" }),
    /permission was denied/,
  );
  assert.match(
    formatUserError("Permission denied by user"),
    /permission was denied/,
  );

  assert.match(
    formatUserError({ name: "NotReadableError" }),
    /busy or unavailable/,
  );
  assert.match(
    formatUserError({ name: "TrackStartError" }),
    /busy or unavailable/,
  );
  assert.match(
    formatUserError(new Error("Could not start audio source")),
    /busy or unavailable/,
  );

  assert.match(
    formatUserError({ name: "OverconstrainedError" }),
    /constraints/,
  );
  assert.match(formatUserError({ name: "SecurityError" }), /secure \(HTTPS/);

  assert.equal(formatUserError(null), "An unexpected error occurred");
  assert.equal(
    formatUserError(new Error("boom"), "Recording failed"),
    "Recording failed: boom",
  );
  // Does not double-prefix when message already starts with context
  assert.equal(
    formatUserError(new Error("Recording failed: already"), "Recording failed"),
    "Recording failed: already",
  );
});
