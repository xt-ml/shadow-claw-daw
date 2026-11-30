import test from "node:test";
import assert from "node:assert/strict";
import { clampWaveSelection } from "./clamp-wave-selection.js";

test("clampWaveSelection", () => {
  assert.deepEqual(clampWaveSelection(), {
    startSec: 0,
    endSec: 0,
    lengthSec: 0,
  });
  assert.deepEqual(
    clampWaveSelection({ startSec: 3.5, endSec: 1.2, durationSec: 2.0 }),
    { startSec: 1.2, endSec: 2, lengthSec: 0.8 },
  );
  assert.deepEqual(
    clampWaveSelection({ startSec: -1, endSec: 0.5, durationSec: 4 }),
    { startSec: 0, endSec: 0.5, lengthSec: 0.5 },
  );
});
