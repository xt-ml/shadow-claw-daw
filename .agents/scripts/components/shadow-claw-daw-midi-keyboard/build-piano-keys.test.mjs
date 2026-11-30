import test from "node:test";
import assert from "node:assert/strict";
import { buildPianoKeys } from "./build-piano-keys.js";

test("buildPianoKeys", () => {
  assert.ok(buildPianoKeys(9, 2).every((k) => k.pitch <= 127));
});
