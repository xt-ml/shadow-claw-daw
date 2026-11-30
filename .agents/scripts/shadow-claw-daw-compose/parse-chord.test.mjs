import test from "node:test";
import assert from "node:assert/strict";
import { parseChord } from "./parse-chord.js";

test("parseChord edge cases", () => {
  assert.equal(parseChord(null).rootName, "C");
  assert.equal(parseChord("!!!").rootName, "C");
  assert.equal(parseChord("Am7/E").bass, 52);
  assert.equal(parseChord("Cunknown").quality, "unknown");
});
