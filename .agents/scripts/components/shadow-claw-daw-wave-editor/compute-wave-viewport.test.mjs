import test from "node:test";
import assert from "node:assert/strict";
import { computeWaveViewport } from "./compute-wave-viewport.js";

test("computeWaveViewport", () => {
  assert.deepEqual(computeWaveViewport(), {
    viewStartSec: 0,
    viewEndSec: 1,
    viewDurSec: 1,
  });
  assert.deepEqual(
    computeWaveViewport({ durationSec: 4, zoom: 4, scrollFrac: 0.5 }),
    { viewStartSec: 1.5, viewEndSec: 2.5, viewDurSec: 1 },
  );
  assert.equal(
    computeWaveViewport({ durationSec: 2, zoom: 100, scrollFrac: 2 })
      .viewEndSec,
    2,
  );
  assert.equal(
    computeWaveViewport({ durationSec: 0, zoom: 0, scrollFrac: -1 })
      .viewStartSec,
    0,
  );
});
