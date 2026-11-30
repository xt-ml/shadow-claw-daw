import test from "node:test";
import assert from "node:assert/strict";
import { findSilenceRegions } from "./find-silence-regions.js";

test("findSilenceRegions edge cases", () => {
  findSilenceRegions([new Float32Array(0)]);
});
