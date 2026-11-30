import test from "node:test";
import assert from "node:assert/strict";
import { freqToNoteName } from "./freq-to-note-name.js";

test("freqToNoteName edge cases", () => {
  assert.equal(freqToNoteName(0), "--");
});
