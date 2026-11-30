import test from "node:test";
import assert from "node:assert/strict";
import { computeCellActiveMap } from "./compute-cell-active-map.js";

test("computeCellActiveMap", () => {
  assert.equal(computeCellActiveMap(null).size, 0);
  assert.equal(computeCellActiveMap([{ pitch: 60, position: 0 }, {}]).size, 1);
});
