import test from "node:test";
import assert from "node:assert/strict";
import { formatMidiStatusBadge } from "./format-midi-status-badge.js";

test("formatMidiStatusBadge", () => {
  assert.equal(
    formatMidiStatusBadge({ status: "ready", inputs: [{ id: "1" }] }).title,
    "Web MIDI ready (1 input)",
  );
  assert.equal(
    formatMidiStatusBadge({
      status: "ready",
      inputs: [{ id: "1" }, { id: "2" }],
    }).title,
    "Web MIDI ready (2 inputs)",
  );
  assert.equal(
    formatMidiStatusBadge({ status: "ready", inputs: null }).label,
    "MIDI (0)",
  );
  assert.equal(
    formatMidiStatusBadge({ status: "denied" }).title.includes("denied"),
    true,
  );
  assert.equal(
    formatMidiStatusBadge({ status: "unsupported" }).title.includes(
      "unavailable",
    ),
    true,
  );
  assert.equal(formatMidiStatusBadge().label, "MIDI (--)");
  assert.equal(formatMidiStatusBadge(null).label, "MIDI (--)");
});
