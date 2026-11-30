import test from "node:test";
import assert from "node:assert/strict";
import { createRng } from "./create-rng.js";

test("createRng edge cases", () => {
  const rng = createRng();
  assert.ok(rng() >= 0 && rng() < 1);
});
