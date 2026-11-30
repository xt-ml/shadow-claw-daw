import test from "node:test";
import assert from "node:assert/strict";
import { buildTrackFxChain } from "./build-track-fx-chain.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("buildTrackFxChain covers all device types, params, fallback reverb, and disconnect", () => {
  const ctx = new FakeAudioContext();
  const empty = buildTrackFxChain(null, ctx.destination, []);
  empty.disconnect();
  assert.equal(empty.input, ctx.destination);

  const chain = buildTrackFxChain(
    ctx,
    ctx.destination,
    [
      null,
      { type: "fold", enabled: false },
      { type: "fold", drive: 9 },
      { type: "waveshaper", equation: "hardclip", driveDb: 8 },
      { type: "waveshaper" },
      { type: "crusher", bits: 6 },
      { type: "crusher" },
      {
        type: "revamp",
        hpFreq: 80,
        lowGain: 3,
        midGain: -2,
        midFreq: 1000,
        midQ: 2,
        highGain: 4,
      },
      { type: "eq" },
      { type: "filter", filterType: "lowpass", frequency: 800, Q: 2 },
      {
        type: "biquad",
        params: { type: "bandpass" },
        cutoff: 500,
        resonance: 1.5,
      },
      { type: "biquad" },
      {
        type: "compressor",
        threshold: -18,
        ratio: 6,
        attack: 0.01,
        release: 0.2,
      },
      { type: "maximizer" },
      { type: "delay", time: 2, mix: 0.4, feedback: 0.5 },
      { type: "delay" },
      { type: "reverb", decay: 0.3, damping: 0.4, preDelayMs: 5, wet: 0.3 },
      { type: "reverb" },
      { type: "stereotool", pan: -0.5 },
      { type: "stereotool" },
      { type: "" },
    ],
    0,
  );
  assert.ok(chain.nodes.length > 10);
  // Make one node throw on disconnect to cover catch branch
  chain.nodes[0].disconnect = () => {
    throw new Error("boom");
  };
  chain.disconnect();

  // Context without createConvolver -> fallback delay path
  const noConvCtx = new FakeAudioContext();
  noConvCtx.createConvolver = undefined;
  const fbChain = buildTrackFxChain(noConvCtx, noConvCtx.destination, [
    { type: "reverb", mix: 0.2 },
  ]);
  assert.ok(fbChain.nodes.length > 0);
  fbChain.disconnect();
});
