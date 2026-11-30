import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { formatMidiStatusBadge } from "./format-midi-status-badge.js";
import { formatCaptureButtonState } from "./format-capture-button-state.js";

test("shadow-claw-daw-transport: formatMidiStatusBadge and native <dialog> compliance", async () => {
  assert.equal(
    formatMidiStatusBadge({ status: "ready", inputs: [{ id: "1" }] }).label,
    "MIDI (1)",
  );
  assert.equal(
    formatMidiStatusBadge({ status: "unsupported", inputs: [] }).label,
    "MIDI (Keys)",
  );

  const src = await fs.readFile(
    new URL("./shadow-claw-daw-transport.js", import.meta.url),
    "utf8",
  );
  const midiDialogMatch = src.match(
    /<shadow-claw-dialog id="scdaw-midi-dialog"[\s\S]*?<\/shadow-claw-dialog>/,
  );
  assert.ok(midiDialogMatch, "Expected #scdaw-midi-dialog");
  assert.match(src, /showModal\(\)/);
  assert.match(src, /overscroll-behavior:\s*contain/);
  assert.doesNotMatch(midiDialogMatch[0], /role=["']dialog["']/);
  assert.doesNotMatch(midiDialogMatch[0], /aria-modal/);

  const capEmpty = formatCaptureButtonState(0, 0);
  assert.equal(capEmpty.label, "⏺ Capture");
  assert.equal(capEmpty.hasNotes, false);

  const capReady = formatCaptureButtonState(4, 0);
  assert.equal(capReady.label, "⏺ Capture (4)");
  assert.equal(capReady.hasNotes, true);

  const capDone = formatCaptureButtonState(0, 4);
  assert.equal(capDone.label, "✓ Captured 4");

  const captureDialogMatch = src.match(
    /<shadow-claw-dialog id="scdaw-capture-dialog"[\s\S]*?<\/shadow-claw-dialog>/,
  );
  assert.ok(captureDialogMatch, "Expected #scdaw-capture-dialog");
  assert.doesNotMatch(captureDialogMatch[0], /role=["']dialog["']/);
  assert.doesNotMatch(captureDialogMatch[0], /aria-modal/);
});
