import test from "node:test";
import assert from "node:assert/strict";
import { dbToLin } from "./db-to-lin.js";

test("dbToLin edge cases", () => {
  assert.equal(dbToLin(-120), 0);
  assert.ok(Math.abs(dbToLin(0) - 1) < 1e-6);
});
