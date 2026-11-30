import test from "node:test";
import assert from "node:assert/strict";
import { parseProgression } from "./parse-progression.js";

test("parseProgression edge cases", () => {
  assert.equal(parseProgression(null).length, 1);
  assert.equal(parseProgression("   |   ").length, 1);
  assert.equal(parseProgression("C - G - Am - F").length, 4);
  assert.equal(parseProgression("C G Am F").length, 4);
});
