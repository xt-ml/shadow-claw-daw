import test from "node:test";
import assert from "node:assert/strict";
import { triggerTubular } from "./trigger-tubular.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("triggerTubular covers feedback, opDetune, LFO, <2 ops fallback, release, setPitchBend, updateParams", () => {
  const ctx = new FakeAudioContext();
  const h = triggerTubular(
    ctx,
    ctx.destination,
    { pitch: 60, duration: 480, velocity: 0.8 },
    0,
    {
      algorithm: 1,
      feedback: 0.6,
      op1Detune: 5,
      op2Detune: -5,
      lfoPitchDepth: 15,
      lfoRate: 5,
    },
    120,
    1,
    { gate: true },
  );
  h.setPitchBend(1, 0.1);
  h.updateParams({ modIndex: 3, brightness: 0.9, op2Level: 0.8 }, 0.1);
  h.release(0.2);
  h.release(0.3);

  // Single active operator fallback + no setTargetAtTime + cancelAndHoldAtTime
  const ctx2 = new FakeAudioContext();
  ctx2.createPeriodicWave = undefined;
  const origGain = ctx2.createGain.bind(ctx2);
  ctx2.createGain = () => {
    const g = origGain();
    g.gain.cancelAndHoldAtTime = () => {};
    g.gain.setTargetAtTime = undefined;
    return g;
  };
  const h2 = triggerTubular(ctx2, ctx2.destination, {}, 0, {
    algorithm: 32,
    feedback: 0.5,
    op1Level: 0,
    op2Level: 0,
    op3Level: 0,
    op4Level: 0,
    op5Level: 0,
    op6Level: 0,
  });
  h2.updateParams({ modIndex: 2 }, 0.1);
  h2.release(0.1);
});
