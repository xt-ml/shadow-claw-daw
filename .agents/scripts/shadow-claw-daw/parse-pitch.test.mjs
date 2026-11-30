import test from "node:test";
import assert from "node:assert/strict";
import { parsePitch } from "./parse-pitch.js";

test("parsePitch edge cases", () => {
  assert.equal(parsePitch(60), 60);
  assert.equal(parsePitch("C4"), 60);
  assert.equal(parsePitch("62"), 62);
  assert.equal(parsePitch(null), 0);
});
