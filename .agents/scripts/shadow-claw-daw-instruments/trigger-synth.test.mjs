import test from "node:test";
import assert from "node:assert/strict";
import { triggerSynth } from "./trigger-synth.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("triggerSynth covers pulse, horn, bandpass/highpass, lfoPitchDepth, osc2, sub, noise, release, setPitchBend, updateParams", () => {
  const ctx = new FakeAudioContext();
  const h = triggerSynth(
    ctx,
    ctx.destination,
    { pitch: 60, duration: 480, velocity: 0.8 },
    0,
    {
      waveform: "pulse",
      pulseWidth: 0.25,
      filterType: "bandpass",
      cutoff: 1200,
      resonance: 2,
      filterEnvAmount: 600,
      unisonCount: 2,
      unisonDetune: 10,
      osc2Mix: 0.4,
      osc2Detune: 7,
      subMix: 0.3,
      noiseMix: 0.2,
      lfoPitchDepth: 25,
      lfoRate: 6,
      lfoWaveform: "triangle",
      drive: 0.5,
      monophonic: true,
    },
    120,
    1,
    { gate: true },
  );
  h.setPitchBend(2, 0.1);
  h.updateParams({ cutoff: 2000, resonance: 3, detune: 15 }, 0.1);
  h.release(0.2);
  h.release(0.3);

  // Horn filter + fallback when setTargetAtTime is missing and cancelAndHoldAtTime is present
  const ctx2 = new FakeAudioContext();
  const origGain = ctx2.createGain.bind(ctx2);
  ctx2.createGain = () => {
    const g = origGain();
    g.gain.cancelAndHoldAtTime = () => {};
    return g;
  };
  const origFilt = ctx2.createBiquadFilter.bind(ctx2);
  ctx2.createBiquadFilter = () => {
    const f = origFilt();
    f.frequency.setTargetAtTime = undefined;
    f.Q.setTargetAtTime = undefined;
    return f;
  };
  const origOsc = ctx2.createOscillator.bind(ctx2);
  ctx2.createOscillator = () => {
    const o = origOsc();
    o.detune.setTargetAtTime = undefined;
    o.setPeriodicWave = () => {
      throw new Error("no pw");
    };
    return o;
  };
  const h2 = triggerSynth(ctx2, ctx2.destination, {}, 0, {
    waveform: "pulse",
    filterType: "horn",
  });
  h2.updateParams({ cutoff: 1500, resonance: 2, detune: 5 }, 0.1);
  h2.release(0.1);
});
