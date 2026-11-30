import test from "node:test";
import assert from "node:assert/strict";
import { SYNTH_ENGINES } from "./synth-engines.js";

test("SYNTH_ENGINES", () => {
  assert.ok(Object.isFrozen(SYNTH_ENGINES));
  assert.ok(SYNTH_ENGINES.length >= 10);
  const engineIds = SYNTH_ENGINES.map((e) => e.id);
  for (const id of [
    "synth",
    "tubular",
    "psg",
    "cubed",
    "808",
    "pluck",
    "neon",
    "korpus",
    "noise-pad",
    "nano",
    "soundfont",
  ]) {
    assert.ok(engineIds.includes(id), `Expected engine ${id}`);
  }
});
