import test from "node:test";
import assert from "node:assert/strict";
import { nextPowerOfTwo } from "./next-power-of-two.js";

test("nextPowerOfTwo edge cases", () => {
  assert.equal(nextPowerOfTwo(0), 2);
});
