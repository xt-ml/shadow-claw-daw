import test from "node:test";
import assert from "node:assert/strict";
import { removeDcOffset } from "./remove-dc-offset.js";

test("removeDcOffset edge cases", () => {
  assert.equal(removeDcOffset([new Float32Array(0)]).channels[0].length, 0);
});
