import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

test("shadow-claw-daw-timeline: renders record-arm-btn for synth/drums tracks too", async () => {
  const src = await fs.readFile(
    new URL("./shadow-claw-daw-timeline.js", import.meta.url),
    "utf8",
  );
  // Ensure record-arm-btn is no longer restricted solely to t.kind === "audio"
  assert.doesNotMatch(
    src,
    /t\.kind\s*===\s*["']audio["']\s*\?\s*`<button[^>]*record-arm-btn/,
  );
});
