import test from "node:test";
import assert from "node:assert/strict";
import { snapSelectionToZeroCrossings } from "./snap-selection-to-zero-crossings.js";
import { makeSine } from "../../../../test/helpers/studio-helpers.mjs";

test("snapSelectionToZeroCrossings", () => {
  assert.deepEqual(
    snapSelectionToZeroCrossings([], {
      startSec: 0.1,
      endSec: 0.5,
      durationSec: 1,
    }),
    {
      startSec: 0.1,
      endSec: 0.5,
      lengthSec: 0.4,
    },
  );
  const snapped = snapSelectionToZeroCrossings(
    [makeSine(100, 8000, 0.5)],
    { startSec: 0.05, endSec: 0.2 },
    8000,
  );
  assert.ok(snapped.lengthSec > 0);
  const snappedDefaultSr = snapSelectionToZeroCrossings(
    [makeSine(100, 8000, 0.5)],
    { startSec: 0.01, endSec: 0.05 },
    0,
  );
  assert.ok(snappedDefaultSr.endSec >= snappedDefaultSr.startSec);
});
