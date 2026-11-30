import test from "node:test";
import assert from "node:assert/strict";
import { findBeatOnsets } from "./find-beat-onsets.js";

test("findBeatOnsets edge cases", () => {
  findBeatOnsets(new Float32Array(0));
});
