import test from "node:test";
import assert from "node:assert/strict";
import { processTrackOfflineFx } from "./process-track-offline-fx.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processTrackOfflineFx covers every FX type, biquad types, and fallbacks", () => {
  const l = makeSine(1024, 440, 22050, 0.7);
  const r = makeSine(1024, 440, 22050, 0.7);

  // Empty / null right
  const passthrough = processTrackOfflineFx(l, null, [], 0, 22050);
  assert.equal(passthrough.outLeft.length, l.length);

  const res = processTrackOfflineFx(
    l,
    r,
    [
      null,
      { type: "fold", enabled: false },
      { type: "fold", drive: 6, wet: 0.8 },
      { type: "fold" },
      { type: "waveshaper", equation: "tanh", drive: 6, wet: 0.9 },
      { type: "waveshaper" },
      { type: "crusher", bits: 6, downsample: 2, wet: 0.8 },
      { type: "crusher" },
      { type: "stereotool", width: 1.4, pan: 0.2 },
      { type: "stereotool" },
      {
        type: "revamp",
        hpFreq: 80,
        lpFreq: 5000,
        lowGain: 2,
        midGain: -2,
        highGain: 2,
        midFreq: 900,
        midQ: 1.5,
      },
      { type: "eq" },
      { type: "filter", filterType: "lowpass", frequency: 2000, Q: 0.8 },
      { type: "biquad", filterType: "bandpass", cutoff: 1000, resonance: 2 },
      { type: "biquad" },
      {
        type: "compressor",
        threshold: -20,
        ratio: 4,
        attack: 0.002,
        release: 0.05,
        wet: 0.8,
      },
      { type: "compressor" },
      { type: "delay", time: 1, feedback: 0.3, wet: 0.3 },
      { type: "delay" },
      { type: "reverb", decay: 0.5, damping: 0.4, preDelayMs: 5, mix: 0.25 },
      { type: "reverb" },
      { type: "tidal", depth: 0.5, rate: 4 },
      { type: "transient", attack: 0.4, sustain: -0.2 },
      { type: "maximizer", ceilingDb: -1, gainDb: 3 },
      { type: "autotune", key: "C", scale: "major" },
      { type: "vocoder", bands: 4, release: 0.03 },
      { type: "" },
    ],
    0,
    22050,
  );
  assert.equal(res.outLeft.length, l.length);
  assert.equal(res.outRight.length, r.length);
});
