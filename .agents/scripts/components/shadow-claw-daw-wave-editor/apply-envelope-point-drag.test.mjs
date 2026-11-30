import test from "node:test";
import assert from "node:assert/strict";
import { applyEnvelopePointDrag } from "./apply-envelope-point-drag.js";

test("applyEnvelopePointDrag", () => {
  assert.equal(applyEnvelopePointDrag().points.length, 1);
  assert.equal(
    applyEnvelopePointDrag(null, { timeSec: 5, value: 3, durationSec: 2 })
      .points[0].time,
    2,
  );
  assert.equal(
    applyEnvelopePointDrag([], { timeSec: 1, value: -1, durationSec: Infinity })
      .points[0].value,
    0,
  );

  const origPts = [
    { time: 0.2, value: 1.0 },
    { time: 0.5, value: 0.8 },
    { time: 0.8, value: 1.2 },
    { time: 1.5, value: 0.5 },
  ];
  // Drag point 0 forward past 0.5 and 0.8 -> eats them
  const fwd = applyEnvelopePointDrag(origPts, {
    index: 0,
    timeSec: 1.0,
    value: 1.4,
    durationSec: 2.0,
    originalPoints: origPts,
  });
  assert.equal(fwd.points.length, 2);
  assert.equal(fwd.draggedIndex, 0);

  // Drag back to 0.3 using originalPoints -> restores 0.5 and 0.8
  const restored = applyEnvelopePointDrag(fwd.points, {
    index: 0,
    timeSec: 0.3,
    value: 1.1,
    durationSec: 2.0,
    originalPoints: origPts,
  });
  assert.equal(restored.points.length, 4);

  // Drag point 3 backward past 0.8 and 0.5 -> eats them
  const bwd = applyEnvelopePointDrag(origPts, {
    index: 3,
    timeSec: 0.4,
    value: 0.6,
    durationSec: Infinity,
  });
  assert.equal(bwd.points.length, 2);

  // Null/zero timeSec & value fallbacks on non-empty points (finite & infinite durationSec)
  const fallbackFin = applyEnvelopePointDrag(origPts, {
    index: 1,
    timeSec: 0,
    value: undefined,
    durationSec: 2.0,
  });
  assert.equal(fallbackFin.points[fallbackFin.draggedIndex].value, 1);
  const fallbackInf = applyEnvelopePointDrag(origPts, {
    index: 1,
    timeSec: 0,
    value: null,
    durationSec: Infinity,
  });
  assert.equal(fallbackInf.points[fallbackInf.draggedIndex].time, 0);
});
