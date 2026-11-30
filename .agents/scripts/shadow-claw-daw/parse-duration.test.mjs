import test from "node:test";
import assert from "node:assert/strict";
import { parseDuration } from "./parse-duration.js";

test("parseDuration edge cases", () => {
  for (const d of [
    240,
    null,
    "1/32",
    "1/16t",
    "1/16",
    "1/8t",
    "1/16.",
    "1/8",
    "1/4t",
    "1/8.",
    "1/4",
    "1/4.",
    "1/2",
    "1/2.",
    "3/4",
    "1/1",
    "1 bar",
    "2.5 beats",
    "2 bars",
    "300",
    "invalid",
  ]) {
    assert.ok(parseDuration(d) > 0);
  }
});
