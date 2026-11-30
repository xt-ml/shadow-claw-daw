import test from "node:test";
import assert from "node:assert/strict";
import { createHistory } from "./create-history.js";

test("createHistory edge cases", () => {
  const hist = createHistory(2);
  assert.equal(hist.size(), 0);
  hist.push({ a: 1 });
  hist.push({ a: 2 });
  hist.push({ a: 3 });
  assert.equal(hist.size(), 2);
  assert.deepEqual(hist.undo(), { a: 3 });
  hist.clear();
  assert.equal(hist.undo(), null);
});
