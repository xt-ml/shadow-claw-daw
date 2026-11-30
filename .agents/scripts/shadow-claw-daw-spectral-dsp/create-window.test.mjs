import test from "node:test";
import assert from "node:assert/strict";
import { createWindow } from "./create-window.js";

test("createWindow edge cases", () => {
  for (const w of [
    "rectangular",
    "bartlett",
    "hamming",
    "blackman",
    "blackmanHarris",
    "hann",
    "",
  ]) {
    assert.equal(createWindow(32, w).length, 32);
  }
});
