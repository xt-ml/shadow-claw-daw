import test from "node:test";
import assert from "node:assert/strict";
import { computeTimelineTicks } from "./compute-timeline-ticks.js";

test("computeTimelineTicks", () => {
  assert.equal(computeTimelineTicks(0, null).length, 4);
  assert.equal(
    computeTimelineTicks(
      2,
      [4, 4],
      [
        { bar: 1, signature: [3, 4] },
        { bar: 2, signature: [5, 8] },
      ],
    ).length,
    8,
  );
});
