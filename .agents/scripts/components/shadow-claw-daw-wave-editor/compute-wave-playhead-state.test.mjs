import test from "node:test";
import assert from "node:assert/strict";
import { PPQN } from "../../shadow-claw-daw/ppqn.js";
import { computeWavePlayheadState } from "./compute-wave-playhead-state.js";

test("computeWavePlayheadState", () => {
  assert.deepEqual(computeWavePlayheadState(), {
    visible: false,
    leftPct: 0,
    clipTimeSec: 0,
  });
  const clip = { id: "c1", time: 2, duration: 4 };
  assert.equal(
    computeWavePlayheadState({
      playing: true,
      positionPpqn: 0, // beat 0 < clip.time 2
      clip,
      bpm: 120,
      viewStartSec: 0,
      viewEndSec: 2,
    }).visible,
    false,
  );
  // After clip end + bpm fallback + zero time/duration fallbacks
  assert.equal(
    computeWavePlayheadState({
      playing: true,
      positionPpqn: 10 * PPQN.Quarter,
      clip: { id: "c0", time: 0, duration: 0 },
      bpm: 0,
      viewStartSec: 0,
      viewEndSec: 2,
    }).visible,
    false,
  );
  const visibleRes = computeWavePlayheadState({
    playing: true,
    positionPpqn: 4 * PPQN.Quarter, // beat 4 => 2 beats into clip => 1.0s at 120bpm
    clip,
    bpm: 120,
    viewStartSec: 0,
    viewEndSec: 2,
  });
  assert.equal(visibleRes.visible, true);
  assert.equal(visibleRes.leftPct, 50);
  assert.equal(visibleRes.clipTimeSec, 1);

  // Outside viewport (both before viewStartSec and after viewEndSec)
  assert.equal(
    computeWavePlayheadState({
      playing: true,
      positionPpqn: 4 * PPQN.Quarter,
      clip,
      bpm: 120,
      viewStartSec: 1.5,
      viewEndSec: 2,
    }).visible,
    false,
  );
  assert.equal(
    computeWavePlayheadState({
      playing: true,
      positionPpqn: 4 * PPQN.Quarter,
      clip,
      bpm: 120,
      viewStartSec: 0,
      viewEndSec: 0.5,
    }).visible,
    false,
  );
});
