import test from "node:test";
import assert from "node:assert/strict";
import { calculateTimelineSeekPpqn } from "./calculate-timeline-seek-ppqn.js";

test("calculateTimelineSeekPpqn", () => {
  assert.equal(calculateTimelineSeekPpqn({ clientX: 50, rect: null }), 0);
  assert.equal(
    calculateTimelineSeekPpqn({ clientX: 50, rect: { left: 0, width: 0 } }),
    0,
  );
  assert.equal(
    calculateTimelineSeekPpqn({
      clientX: 100,
      rect: { left: 0, width: 400 },
      lengthBars: 4,
      snapMode: "bar",
      signature: null,
    }),
    3840,
  );
  assert.equal(
    calculateTimelineSeekPpqn({
      clientX: 250,
      rect: { left: 0, width: 400 },
      lengthBars: 4,
      snapMode: "bar",
      signature: [4, 4],
      signatureMap: [
        { bar: 1, signature: [4, 4] },
        { bar: 3, signature: [3, 4] },
      ],
    }),
    7680,
  );
  assert.ok(
    calculateTimelineSeekPpqn({
      clientX: 123,
      rect: { left: 0, width: 400 },
      totalPulses: 4000,
      snapMode: "off",
    }) > 0,
  );
  assert.ok(
    calculateTimelineSeekPpqn({
      clientX: 100,
      rect: { left: 0, width: 400 },
      lengthBars: 2,
      snapMode: "beat",
      signature: [3, 4],
    }) >= 0,
  );
});
