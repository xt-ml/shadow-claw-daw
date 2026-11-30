import test from "node:test";
import assert from "node:assert/strict";
import { computeLabelLayout } from "./compute-label-layout.js";

test("computeLabelLayout", () => {
  assert.deepEqual(computeLabelLayout([], 16), []);
  assert.deepEqual(computeLabelLayout(null, 16), []);
  const layout = computeLabelLayout(
    [
      { id: "l1", title: "Point", startBeat: 4 },
      { id: "l2", title: "Region", startBeat: 2, endBeat: 6 },
      { id: "l3", title: "Missing" },
    ],
    0,
  );
  assert.equal(layout.length, 3);
  assert.equal(layout[0].isRegion, false);
  assert.equal(layout[1].isRegion, true);
});
