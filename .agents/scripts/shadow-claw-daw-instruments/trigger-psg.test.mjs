import test from "node:test";
import assert from "node:assert/strict";
import { triggerPsg } from "./trigger-psg.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("triggerPsg covers ym/ay/noise/mix modes, duty, periodicWave error, arp, gate, release, setPitchBend", () => {
  const ctx = new FakeAudioContext();
  // Standard ym with duty != 0.5 and arp
  const h1 = triggerPsg(
    ctx,
    ctx.destination,
    { pitch: 60, duration: 960, velocity: 0.8 },
    0,
    { mode: "ym", duty: 0.25, arpSteps: 7, noisePeriod: 8 },
    120,
    1,
    { gate: true },
  );
  h1.setPitchBend(2, 0.1);
  h1.release(0.1);
  h1.release(0.2); // idempotent

  // Noise-only mode + mix mode + ay mode + cancelAndHoldAtTime
  const hNoise = triggerPsg(ctx, ctx.destination, {}, 0, { mode: "noise" });
  hNoise.setPitchBend(1);
  hNoise.release(0.1);

  const hMix = triggerPsg(ctx, ctx.destination, { pitch: 64 }, 0, {
    mode: "mix",
    duty: 0.5,
  });
  hMix.release(0.05);

  const hAy = triggerPsg(ctx, ctx.destination, { pitch: 67 }, 0, {
    mode: "ay",
    duty: 0.25,
  });
  hAy.release(0.05);

  // Trigger setPeriodicWave catch branch
  const errCtx = new FakeAudioContext();
  const origCreateOsc = errCtx.createOscillator.bind(errCtx);
  errCtx.createOscillator = () => {
    const o = origCreateOsc();
    o.setPeriodicWave = () => {
      throw new Error("pw err");
    };
    return o;
  };
  const origCreateGain = errCtx.createGain.bind(errCtx);
  errCtx.createGain = () => {
    const g = origCreateGain();
    g.gain.cancelAndHoldAtTime = () => {};
    g.gain.cancelScheduledValues = () => {};
    return g;
  };
  const hErr = triggerPsg(errCtx, errCtx.destination, { pitch: 60 }, 0, {
    duty: 0.25,
  });
  hErr.release(0.05);
});
