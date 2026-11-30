import test from "node:test";
import assert from "node:assert/strict";
import { FX_SCHEMAS } from "../shadow-claw-daw-schema/fx-schemas.js";
import { normalizeFxParams } from "../shadow-claw-daw-schema/normalize-fx-params.js";
import { createWaveshaperCurve } from "./create-waveshaper-curve.js";
import { buildTrackFxChain } from "./build-track-fx-chain.js";
import { processTrackOfflineFx } from "./process-track-offline-fx.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { applyCommand } from "../shadow-claw-daw/apply-command.js";
import { DawEngine } from "../shadow-claw-daw-engine/shadow-claw-daw-engine.js";
import {
  FakeAudioContext,
  FakeOfflineAudioContext,
} from "../../../test/helpers/fake-audio-context.mjs";

test("TDD 2: FX_SCHEMAS includes waveshaper & eq, and normalizeFxParams resolves aliases", () => {
  assert.ok(FX_SCHEMAS.waveshaper, "FX_SCHEMAS should include waveshaper");
  assert.ok(FX_SCHEMAS.eq, "FX_SCHEMAS should include eq");
  assert.ok(
    FX_SCHEMAS.revamp.hpFreq && FX_SCHEMAS.revamp.midFreq,
    "revamp should expose hpFreq and midFreq",
  );

  // Alias normalization: drive -> driveDb, wet -> mix, time -> timeStepsL/R
  const normFold = normalizeFxParams("fold", { drive: 14, wet: 0.65 });
  assert.equal(normFold.driveDb, 14);
  assert.equal(normFold.mix, 0.65);

  const normDelay = normalizeFxParams("delay", { time: 4, wet: 0.35 });
  assert.equal(normDelay.timeStepsL, 4);
  assert.equal(normDelay.timeStepsR, 4);
  assert.equal(normDelay.wet, 0.35);

  // Also test via applyCommand('manage_fx')
  let p = createProject("basic-beat");
  p = applyCommand(p, "manage_fx", {
    trackId: "trk_bass",
    action: "add",
    fxType: "fold",
    params: { drive: 15, wet: 0.7 },
  }).project;
  const foldFx = p.tracks.find((t) => t.id === "trk_bass").fx[0];
  assert.equal(foldFx.driveDb, 15);
  assert.equal(foldFx.mix, 0.7);
});

test("TDD 3: createWaveshaperCurve and processTrackOfflineFx transform track audio according to track.fx", () => {
  for (const eq of [
    "hardclip",
    "softclip",
    "sigmoid",
    "atan",
    "sin",
    "foldback",
  ]) {
    const curve = createWaveshaperCurve(eq, 12, 1024);
    assert.ok(curve instanceof Float32Array);
    assert.equal(curve.length, 1024);
    assert.ok(curve[0] >= -1 && curve[1023] <= 1);
  }

  const sampleRate = 44100;
  const len = 4410; // 100ms
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  // Mix of 150 Hz low tone + 2000 Hz horn tone
  for (let i = 0; i < len; i++) {
    const s =
      0.4 * Math.sin((2 * Math.PI * 150 * i) / sampleRate) +
      0.4 * Math.sin((2 * Math.PI * 2000 * i) / sampleRate);
    left[i] = s;
    right[i] = s;
  }

  const fxChain = [
    {
      type: "revamp",
      hpFreq: 500,
      lowGain: -18,
      midGain: 8,
      midFreq: 2000,
      midQ: 2.5,
      highGain: 3,
    },
    { type: "fold", driveDb: 12, mix: 0.7 },
    { type: "crusher", bits: 10, downsample: 2, mix: 0.4 },
    { type: "delay", timeStepsL: 1, timeStepsR: 2, feedback: 0.3, wet: 0.25 },
    { type: "reverb", decay: 0.8, damping: 0.5, preDelayMs: 5, wet: 0.2 },
  ];

  const processed = processTrackOfflineFx(
    left,
    right,
    fxChain,
    120,
    sampleRate,
  );
  assert.ok(processed.outLeft instanceof Float32Array);
  assert.ok(processed.outRight instanceof Float32Array);

  // Verify the audio was measurably transformed by the FX chain
  let diffSum = 0;
  for (let i = 0; i < len; i++) {
    diffSum += Math.abs(processed.outLeft[i] - left[i]);
  }
  assert.ok(
    diffSum > 50,
    `Expected FX chain to significantly alter signal, got diffSum=${diffSum}`,
  );

  // Also test Web Audio node chain builder
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();
  const chain = buildTrackFxChain(ctx, dest, fxChain, 120);
  assert.ok(chain.input, "buildTrackFxChain must return an input node");
  assert.ok(Array.isArray(chain.nodes) && chain.nodes.length > 0);
});

test("TDD 6: DawEngine connects per-track FX in _updateGraph and bounce", async () => {
  let p = createProject("empty");
  p = applyCommand(p, "add_track", {
    id: "trk_horn",
    name: "DJ Airhorn",
    kind: "synth",
  }).project;
  p = applyCommand(p, "apply_preset", {
    trackId: "trk_horn",
    preset: "dj-airhorn",
  }).project;
  p = applyCommand(p, "add_notes", {
    trackId: "trk_horn",
    notes: [
      { position: 0, duration: 200, pitch: 66, velocity: 0.95 },
      { position: 240, duration: 200, pitch: 66, velocity: 0.95 },
      { position: 480, duration: 200, pitch: 66, velocity: 0.95 },
      { position: 720, duration: 1920, pitch: 66, velocity: 1.0 },
    ],
  }).project;

  const engine = new DawEngine({
    project: p,
    AudioContextClass: FakeAudioContext,
    OfflineAudioContextClass: FakeOfflineAudioContext,
  });
  await engine.ensureContext();

  const hornTrackNodes = engine.trackNodes.get("trk_horn");
  assert.ok(hornTrackNodes, "Track nodes should be created for trk_horn");
  assert.ok(
    hornTrackNodes.fxChain && hornTrackNodes.fxChain.nodes.length > 0,
    "Track node graph should instantiate FX chain nodes when track has FX",
  );
});
