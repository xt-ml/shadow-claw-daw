import test from "node:test";
import assert from "node:assert/strict";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { FakeOfflineAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { DawEngine } from "./shadow-claw-daw-engine.js";
import { scdaw } from "./scdaw.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { withGlobals } from "../../../test/helpers/engine-test-helpers.mjs";
import { createMockOpfs } from "../../../test/helpers/engine-test-helpers.mjs";
import { createMockDocument } from "../../../test/helpers/engine-test-helpers.mjs";
import { FakeScriptProcessorAudioContext } from "../../../test/helpers/engine-test-helpers.mjs";
import { LoudOfflineAudioContext } from "../../../test/helpers/engine-test-helpers.mjs";
import { buildPcmWav } from "../../../test/helpers/engine-test-helpers.mjs";

test("engine: shared AudioHost supplies the context and DAW output bus", async () => {
  const ctx = new FakeAudioContext();
  const dawOutput = ctx.createGain();
  const hostState = new Set();
  let resumed = 0;
  const host = {
    getContext: () => ctx,
    getBus: (name) => ({
      getInputNode: () => dawOutput,
      getOutputNode: () => dawOutput,
      name,
    }),
    resume: async () => {
      resumed += 1;
      await ctx.resume();
    },
    subscribe: (listener) => {
      hostState.add(listener);
      return () => hostState.delete(listener);
    },
  };

  const engine = new DawEngine({ audioHost: host });

  assert.equal(engine.ctx, ctx);
  assert.equal(engine.graph.masterAnalyser.outputs[0], dawOutput);
  assert.equal(engine.getAudioInputNode("vm"), dawOutput);
  await engine.unlockAudio();
  assert.equal(resumed, 1);
  assert.equal(engine.getState().audio, "running");
});

test("engine: VM recording uses the optional VM bus input", async () => {
  const ctx = new FakeAudioContext();
  const vmOutput = ctx.createGain();
  const host = {
    getContext: () => ctx,
    getBus: (name) => ({
      getInputNode: () => (name === "daw" ? ctx.createGain() : vmOutput),
      getOutputNode: () => (name === "daw" ? ctx.createGain() : vmOutput),
    }),
    resume: async () => ctx.resume(),
    subscribe: () => () => {},
  };
  const project = createProject("VM Recording");
  const engine = new DawEngine({ audioHost: host, project });
  try {
    const added = await engine.sendCommand("add_track", {
      kind: "audio",
      name: "VM Input",
    });
    const result = await engine.startRecording(added.trackId, { input: "vm" });

    assert.ok(result.ok);
    assert.equal(engine._recorder._audioInputNode, vmOutput);
    await engine.stopRecording();
  } finally {
    await engine.stop();
  }
});

test("engine: localStorage restore/persist, AudioContext init variants, Worker clock, errors, and track graph", async () => {
  const savedProj = createProject("basic-beat");
  savedProj.bpm = 133;
  const store = new Map([["scdaw:project", JSON.stringify(savedProj)]]);

  // 1. Valid localStorage restore + window.AudioContext + Worker clock
  let workerPosted = [];
  class MockWorker {
    constructor() {
      this.onmessage = null;
    }
    postMessage(msg) {
      workerPosted.push(msg);
      if (msg === "start" && this.onmessage) this.onmessage({ data: "tick" });
    }
  }
  await withGlobals(
    {
      window: {
        localStorage: {
          getItem: (k) => store.get(k) ?? null,
          setItem: (k, v) => store.set(k, v),
        },
        AudioContext: FakeAudioContext,
      },
      Worker: MockWorker,
      URL: { createObjectURL: () => "blob:worker", revokeObjectURL: () => {} },
    },
    async () => {
      const engine = new DawEngine();
      assert.equal(engine.getProject().bpm, 133);
      assert.ok(engine.trackNodes.size > 0);
      // Trigger AudioContext statechange listener
      engine.ctx.state = "running";
      engine.ctx.dispatchEvent(new Event("statechange"));
      assert.equal(engine.getState().audio, "running");

      // Worker start & pause & stop
      await engine.play();
      await engine.pause();
      await engine.play();
      await engine.stop();
      assert.ok(workerPosted.includes("start"));
      assert.ok(workerPosted.includes("stop"));

      // reportError + clearError
      let errEvent = null;
      engine.addEventListener("scdaw-error", (e) => {
        errEvent = e.detail;
      });
      const detail = engine.reportError(
        { name: "NotFoundError" },
        { title: "Mic", context: "Rec" },
      );
      assert.equal(detail.code, "NotFoundError");
      assert.ok(errEvent);
      engine.clearError();
      assert.equal(engine.getState().lastError, null);
    },
  );

  // 2. Invalid JSON in localStorage + webkitAudioContext + throwing AudioContext
  await withGlobals(
    {
      window: {
        localStorage: {
          getItem: () => "{invalid-json",
          setItem: () => {
            throw new Error("QuotaExceeded");
          },
        },
        webkitAudioContext: class {
          constructor() {
            throw new Error("ctx init failed");
          }
        },
      },
    },
    async () => {
      const engine = new DawEngine();
      assert.equal(engine.getState().audio, "unsupported");
      assert.match(engine.getState().lastError, /ctx init failed/);
      assert.equal(await engine.unlockAudio(), "unsupported");
      engine._updateAudioState();
      assert.equal(engine.getState().audio, "unsupported");
      engine._persistProject(engine.getProject()); // swallow quota error
    },
  );

  // 3. Throwing window.localStorage getter + missing AudioContext + ensureContext
  const badWin = {};
  Object.defineProperty(badWin, "localStorage", {
    get() {
      throw new Error("SecurityError");
    },
  });
  await withGlobals({ window: badWin }, async () => {
    const engine = new DawEngine();
    assert.equal(engine.ctx, null);
    assert.equal(engine.getLevels().master.peakDb, -100);
    // Now provide AudioContextClass and call ensureContext
    engine.options.AudioContextClass = FakeAudioContext;
    const ctx = await engine.ensureContext();
    assert.ok(ctx);
    assert.equal(ctx.state, "running");
  });
});

test("engine: transport, scheduler, audio clips, metronome, automation, live notes, capture, and live params", async () => {
  const ctx = new FakeAudioContext();
  // Remove createStereoPanner on first pass? No, keep it and test no-panner separately
  const engine = new DawEngine({ audioContext: ctx });

  // Add an audio track with a clip + sends + FX + automation
  const audioTrk = await engine.sendCommand("add_track", {
    kind: "audio",
    name: "Vocals",
  });
  const fxTrk = await engine.sendCommand("add_track", {
    kind: "synth",
    name: "FX Bus",
  });
  await engine.sendCommand("manage_fx", {
    action: "add",
    trackId: fxTrk.trackId,
    fxType: "delay",
  });
  await engine.sendCommand("set_track_send", {
    trackId: audioTrk.trackId,
    targetTrackId: fxTrk.trackId,
    level: 0.4,
  });

  // Load sample & add clip with playbackRate/detune/fades
  const wav16 = buildPcmWav({
    sampleRate: 8000,
    bitDepth: 16,
    samples: new Array(800).fill(0.25),
  });
  await engine.importAudioFile(audioTrk.trackId, wav16, {
    name: "clip.wav",
    time: 0,
  });
  const clipId = engine
    .getProject()
    .tracks.find((t) => t.id === audioTrk.trackId).audioClips[0].id;
  await engine.sendCommand("set_audio_clip", {
    trackId: audioTrk.trackId,
    clipId,
    patch: { pitchSemitones: 2, warp: true, sourceBpm: 100, fadeIn: 0.05 },
  });

  // Add automation (volume, pan, cutoff) & enable metronome
  const firstTrackId = engine.getProject().tracks[0].id;
  await engine.sendCommand("set_automation", {
    trackId: firstTrackId,
    param: "volume",
    points: [
      { time: 0, value: 0.5 },
      { time: 4, value: 0.9 },
    ],
  });
  await engine.sendCommand("set_automation", {
    trackId: firstTrackId,
    param: "pan",
    points: [
      { time: 0, value: -0.5 },
      { time: 4, value: 0.5 },
    ],
  });
  await engine.sendCommand("set_automation", {
    trackId: firstTrackId,
    param: "cutoff",
    points: [
      { time: 0, value: 400 },
      { time: 4, value: 2400 },
    ],
  });
  await engine.sendCommand("set_metronome", { enabled: true, volume: 0.8 });

  // Preview metronome click
  await engine.previewMetronomeClick(true);
  await engine.previewMetronomeClick(false);

  // Play, advance clock, seek while playing, BPM change while playing, pause, stop, panic
  await engine.play();
  assert.equal(engine.getState().playing, true);
  ctx.currentTime = 0.5;
  engine._onClockTick();
  const playhead = engine.getExactPlayheadPpqn({
    compensateOutputLatency: true,
  });
  assert.ok(playhead > 0);

  // Seek into mid-clip while playing
  const seekRes = engine.seek(480);
  assert.equal(seekRes.ok, true);

  // Change BPM while playing (re-anchors clock)
  await engine.sendCommand("set_transport", { bpm: 130 });

  // getLevels with active graph
  const levels = engine.getLevels();
  assert.ok(levels.master);
  assert.ok(levels.tracks[firstTrackId]);

  await engine.pause();
  await engine.stop();
  engine.panic();

  // Live notes, sustain, pitch bend, re-trigger, capture > 500 cap, commitCapturedMidi
  engine.selectTrack(firstTrackId);
  assert.equal(engine.selectTrack("nonexistent"), firstTrackId);
  assert.equal(engine.selectTrack(null), firstTrackId);

  engine.previewNote(firstTrackId, 60, 0.8, 240);
  engine.previewNote("nonexistent", 60);

  engine.setPitchBend(firstTrackId, 0.5);
  engine.liveNoteOn(firstTrackId, 60, 0.8);
  // Re-trigger same pitch stops previous voice
  engine.liveNoteOn(firstTrackId, 60, 0.9);
  engine.setPitchBend(firstTrackId, -0.5);

  // Sustain pedal holds note-off until released
  engine.setSustainPedal(firstTrackId, true);
  engine.liveNoteOff(firstTrackId, 60);
  engine.setSustainPedal(firstTrackId, false);

  // Capture buffer overflow cap (>500)
  for (let i = 0; i < 505; i++) {
    engine._recordCaptureEvent({
      type: "on",
      trackId: firstTrackId,
      pitch: 60,
      velocity: 0.8,
      ppqn: i,
      timeMs: i,
    });
  }
  assert.equal(engine._captureBuffer.length, 500);
  const commitRes = await engine.commitCapturedMidi(firstTrackId);
  assert.ok(commitRes);
  const emptyCommit = await engine.commitCapturedMidi(firstTrackId);
  assert.equal(emptyCommit.addedCount, 0);

  // Live parameter modulation: track, master, transport (including noop commit)
  assert.equal(engine.commitLiveTrackParam(firstTrackId).noop, true);
  assert.equal(engine.commitLiveMasterParam().noop, true);
  assert.equal(engine.commitLiveTransportParam().noop, true);

  engine.liveNoteOn(firstTrackId, 62, 0.8);
  engine.setLiveTrackParam(firstTrackId, {
    volume: 0.7,
    pan: -0.2,
    params: { cutoff: 900 },
    mute: false,
    solo: true,
    recordArm: true,
    armed: true,
  });
  assert.equal(engine.commitLiveTrackParam(firstTrackId).ok, true);

  engine.setLiveMasterParam({ volume: 0.9 });
  assert.equal(engine.commitLiveMasterParam().ok, true);

  await engine.play();
  engine.setLiveTransportParam({ bpm: 140, swing: 25 });
  engine.setLiveTransportParam({ swing: 0.2 });
  assert.equal(engine.commitLiveTransportParam().ok, true);
  await engine.stop();

  // Remove track with sends to exercise send disconnect cleanup
  await engine.sendCommand("set_track_send", {
    trackId: audioTrk.trackId,
    targetTrackId: fxTrk.trackId,
    level: 0,
  });
  await engine.sendCommand("remove_track", { trackId: audioTrk.trackId });

  // Undo
  const undoRes = await engine.sendCommand("undo");
  assert.equal(undoRes.ok, true);
});

test("engine: loadSample WAV fallback (8/16/24/32i/32f), importAudioFile, processAudioClip, generateAudioClip, analyzeAudioClip, splitClipAtSilences", async () => {
  // 1. Failing decodeAudioData -> exercises decodeWavPcmFallback for all bit depths
  const failingCtx = new FakeAudioContext();
  failingCtx.decodeAudioData = async () => {
    throw new Error("decode failed");
  };
  const engine = new DawEngine({ audioContext: failingCtx });

  await assert.rejects(
    () => engine.loadSample("", new ArrayBuffer(10)),
    /Sample name is required/,
  );
  await assert.rejects(() => engine.loadSample("x", {}), /Invalid buffer/);

  for (const cfg of [
    { bitDepth: 8, audioFormat: 1 },
    { bitDepth: 16, audioFormat: 1 },
    { bitDepth: 24, audioFormat: 1 },
    { bitDepth: 32, audioFormat: 1 },
    { bitDepth: 32, audioFormat: 3 },
  ]) {
    const wav = buildPcmWav({
      ...cfg,
      sampleRate: 8000,
      channels: 2,
      samples: [0.5, -0.5, 0.25, -0.25],
    });
    const info = await engine.loadSample(
      `wav_${cfg.bitDepth}_${cfg.audioFormat}`,
      wav,
    );
    assert.equal(info.numberOfChannels, 2);
  }
  // Non-WAV with failing decodeAudioData rethrows
  await assert.rejects(
    () => engine.loadSample("bad_non_wav", new Uint8Array([1, 2, 3, 4]).buffer),
    /decode failed/,
  );

  // Without ctx -> fallback silent buffer for non-WAV
  const noCtxEngine = new DawEngine({ audioContext: null });
  const silentInfo = await noCtxEngine.loadSample(
    "fallback_non_wav",
    new Uint8Array([1, 2, 3]).buffer,
  );
  assert.equal(silentInfo.sampleRate, 44100);

  // importAudioFile: base64 (with data URI), empty base64 error, File instance, invalid input, missing trackId, auto-create track
  const wav16 = buildPcmWav({
    sampleRate: 8000,
    bitDepth: 16,
    samples: new Array(400).fill(0.4),
  });
  const b64 = Buffer.from(wav16).toString("base64");
  const imp1 = await engine.importAudioFile(
    null,
    `data:audio/wav;base64,${b64}`,
    { name: "b64.wav", time: 0 },
  );
  assert.equal(imp1.ok, true);
  assert.equal(engine.hasSample(imp1.sampleInfo.name), true);
  assert.ok(engine.getSample(imp1.sampleInfo.name));

  if (typeof File !== "undefined") {
    const f = new File([wav16], "upload.wav", { type: "audio/wav" });
    const impFile = await engine.importAudioFile(imp1.trackId, f, { time: 2 });
    assert.equal(impFile.ok, true);
  }

  await assert.rejects(() => engine.importAudioFile(null, ""), /Empty base64/);
  await assert.rejects(
    () => engine.importAudioFile(null, 12345),
    /Invalid audio file/,
  );
  await assert.rejects(
    () => engine.importAudioFile("missing_trk", wav16),
    /Track not found/,
  );

  // generateAudioClip: all 4 generators + auto-track creation
  const genEng = new DawEngine({ audioContext: new FakeAudioContext() });
  const gTone = await genEng.generateAudioClip({
    generator: "tone",
    params: { durationSec: 0.5, frequency: 440 },
  });
  const gNoise = await genEng.generateAudioClip({
    trackId: gTone.trackId,
    generator: "noise",
    params: { durationSec: 0.3 },
  });
  const gDtmf = await genEng.generateAudioClip({
    trackId: gTone.trackId,
    generator: "dtmf",
    params: { digits: "12" },
  });
  const gSil = await genEng.generateAudioClip({
    trackId: gTone.trackId,
    generator: "silence",
    params: { durationSec: 0.5 },
  });
  assert.ok(gTone.ok && gNoise.ok && gDtmf.ok && gSil.ok);

  // processAudioClip: noise_profile (with range), noise_reduction, bake_fades, range-sliced gain, errors
  await assert.rejects(
    () => genEng.processAudioClip({ trackId: "nope" }),
    /Track not found/,
  );
  await assert.rejects(
    () => genEng.processAudioClip({ trackId: gTone.trackId, clipId: "nope" }),
    /Audio clip not found/,
  );

  const np = await genEng.processAudioClip({
    trackId: gTone.trackId,
    clipId: gNoise.clipId,
    effect: "noise_profile",
    startSec: 0,
    endSec: 0.2,
  });
  assert.equal(np.profileCaptured, true);

  const nr = await genEng.processAudioClip({
    trackId: gTone.trackId,
    clipId: gTone.clipId,
    effect: "noise_reduction",
  });
  assert.equal(nr.ok, true);

  const bf = await genEng.processAudioClip({
    trackId: gTone.trackId,
    clipId: gTone.clipId,
    effect: "bake_fades",
    startSec: 0,
    endSec: 0.25,
  });
  assert.equal(bf.ok, true);

  // analyzeAudioClip: stats, spectrum, clipping (+createLabels), silence_finder (+createLabels), beat_finder (+createLabels), spectrogram, range slicing, errors
  await assert.rejects(
    () => genEng.analyzeAudioClip({ trackId: "nope" }),
    /Track not found/,
  );
  await assert.rejects(
    () => genEng.analyzeAudioClip({ trackId: gTone.trackId, clipId: "nope" }),
    /Audio clip not found/,
  );

  // Create a clip with clipping + silence + beat transients
  const sr = 8000;
  const composite = new Float32Array(sr * 2); // 2s
  for (let i = 0; i < sr * 0.4; i++) composite[i] = 1.0; // clipped loud burst
  // 0.4s..1.1s is silence (0.7s)
  for (let i = Math.floor(sr * 1.1); i < sr * 1.6; i++) {
    composite[i] = Math.sin((2 * Math.PI * 220 * i) / sr) * 0.9;
  }
  const compKey = "composite_test";
  genEng._sampleCache.set(
    compKey,
    genEng._channelsToAudioBuffer([composite], sr),
  );
  const compClipRes = await genEng.sendCommand("add_audio_clip", {
    trackId: gTone.trackId,
    clip: {
      name: "Comp",
      sample: compKey,
      time: 0,
      duration: 4,
      offset: 0,
      gain: 1,
      fadeOut: 0.05,
    },
  });
  const compClipId = compClipRes.clipId;

  const st = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "stats",
    startSec: 0,
    endSec: 1.5,
  });
  assert.equal(st.analysis, "stats");
  const sp = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "spectrum",
  });
  assert.equal(sp.analysis, "spectrum");
  const cl = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "clipping",
    params: { createLabels: true },
  });
  assert.equal(cl.analysis, "clipping");
  assert.ok(cl.clippingCount > 0);
  const sf = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "silence_finder",
    params: { createLabels: true, minDurationSec: 0.2 },
  });
  assert.equal(sf.analysis, "silence_finder");
  assert.ok(sf.silenceCount > 0);
  const bfRes = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "beat_finder",
    params: { createLabels: true },
  });
  assert.equal(bfRes.analysis, "beat_finder");
  const sg = await genEng.analyzeAudioClip({
    trackId: gTone.trackId,
    clipId: compClipId,
    analysis: "spectrogram",
  });
  assert.equal(sg.analysis, "spectrogram");

  // splitClipAtSilences: errors, unchanged (no silence), unchanged (all silence), actual split
  await assert.rejects(
    () => genEng.splitClipAtSilences({ trackId: "nope" }),
    /Track not found/,
  );
  await assert.rejects(
    () =>
      genEng.splitClipAtSilences({ trackId: gTone.trackId, clipId: "nope" }),
    /Audio clip not found/,
  );

  const noSilSplit = await genEng.splitClipAtSilences({
    trackId: gTone.trackId,
    clipId: gNoise.clipId,
  });
  assert.equal(noSilSplit.unchanged, true);

  const allSilSplit = await genEng.splitClipAtSilences({
    trackId: gTone.trackId,
    clipId: gSil.clipId,
    minDurationSec: 0.1,
  });
  assert.equal(allSilSplit.unchanged, true);

  const splitRes = await genEng.splitClipAtSilences({
    trackId: gTone.trackId,
    clipId: compClipId,
    minDurationSec: 0.2,
    paddingSec: 0.01,
  });
  assert.ok(splitRes);

  // Missing sample buffer error paths
  const missingClipRes = await genEng.sendCommand("add_audio_clip", {
    trackId: gTone.trackId,
    clip: { name: "Missing", sample: "no_such_sample", time: 0, duration: 2 },
  });
  await assert.rejects(
    () =>
      genEng.processAudioClip({
        trackId: gTone.trackId,
        clipId: missingClipRes.clipId,
        effect: "reverse",
      }),
    /Sample buffer not found/,
  );
  await assert.rejects(
    () =>
      genEng.analyzeAudioClip({
        trackId: gTone.trackId,
        clipId: missingClipRes.clipId,
      }),
    /Sample buffer not found/,
  );
  await assert.rejects(
    () =>
      genEng.splitClipAtSilences({
        trackId: gTone.trackId,
        clipId: missingClipRes.clipId,
      }),
    /Sample buffer not found/,
  );
});

test("engine: bounce, bounceStems, analyzeMix, OPFS save/load, export/import, and recording", async () => {
  // Missing OfflineAudioContext error
  const noOffline = new DawEngine({ audioContext: new FakeAudioContext() });
  await assert.rejects(
    () => noOffline.bounce({ saveToOpfs: false }),
    /OfflineAudioContext is not supported/,
  );
  await assert.rejects(
    () => noOffline.bounceStems({ saveToOpfs: false }),
    /OfflineAudioContext is not supported/,
  );
  const fallbackMix = await noOffline.analyzeMix();
  assert.ok(fallbackMix);

  // Full engine with LoudOfflineAudioContext + Mock OPFS + Mock document
  const mockRoot = createMockOpfs();
  const mockDoc = createMockDocument();

  const origSetTimeout = globalThis.setTimeout;
  await withGlobals(
    {
      navigator: {
        storage: { getDirectory: async () => mockRoot },
      },
      document: mockDoc,
      URL: { createObjectURL: () => "blob:dl", revokeObjectURL: () => {} },
      setTimeout: (fn, ms, ...args) => {
        if (ms >= 10000) {
          fn(...args);
          return 0;
        }
        return origSetTimeout(fn, ms, ...args);
      },
    },
    async () => {
      const ctx = new FakeScriptProcessorAudioContext();
      const engine = new DawEngine({
        audioContext: ctx,
        offlineAudioContextClass: LoudOfflineAudioContext,
      });

      // Configure master FX (maximizer + stereoTool), sends, automation, audio clip
      const p = engine.getProject();
      p.master.fx = [
        { type: "maximizer", threshold: -3, ceiling: -0.3 },
        { type: "stereoTool", width: 1.2, pan: 0 },
      ];
      engine.project.set(p);

      const audioTrk = await engine.sendCommand("add_track", {
        kind: "audio",
        name: "Audio 1",
      });
      await engine.sendCommand("add_audio_clip", {
        trackId: audioTrk.trackId,
        clip: {
          name: "SilentRef",
          sample: "uncached",
          time: 0,
          duration: 2,
          pitchSemitones: 1,
          warp: true,
          sourceBpm: 100,
        },
      });
      await engine.sendCommand("set_track_send", {
        trackId: engine.getProject().tracks[0].id,
        targetTrackId: audioTrk.trackId,
        level: 0.3,
      });
      await engine.sendCommand("set_automation", {
        trackId: engine.getProject().tracks[0].id,
        param: "volume",
        points: [
          { time: 0, value: 0.7 },
          { time: 2, value: 0.9 },
        ],
      });
      await engine.sendCommand("set_automation", {
        trackId: engine.getProject().tracks[0].id,
        param: "pan",
        points: [
          { time: 0, value: -0.2 },
          { time: 2, value: 0.2 },
        ],
      });

      // bounce with bitDepths 16, 24, 32 + OPFS + download
      const b16 = await engine.bounce({
        sampleRate: 8000,
        bitDepth: 16,
        tailSeconds: 0.1,
        saveToOpfs: true,
        saveToWorkspace: true,
        filename: "mix16.wav",
      });
      assert.equal(b16.bitDepth, 16);
      assert.ok(b16.bytes > 44);

      const b32 = await engine.bounce({
        sampleRate: 8000,
        bitDepth: 32,
        tailSeconds: 0.1,
        saveToOpfs: false,
        saveToWorkspace: false,
      });
      assert.equal(b32.bitDepth, 32);

      // bounceStems with taps: post-fader, pre-fader, pre-fx
      const stemsPost = await engine.bounceStems({
        sampleRate: 8000,
        bitDepth: 16,
        tailSeconds: 0.05,
        tap: "post-fader",
        saveToOpfs: true,
        saveToWorkspace: true,
      });
      assert.ok(stemsPost.stems.length >= 2);
      assert.ok(stemsPost.zipBytes > 0);

      const stemsPre = await engine.bounceStems({
        sampleRate: 8000,
        bitDepth: 24,
        tailSeconds: 0.05,
        tap: "pre-fader",
        bundleZip: false,
        includeMaster: false,
        saveToOpfs: false,
        saveToWorkspace: false,
      });
      assert.equal(stemsPre.zipBuffer, null);

      // analyzeMix: loud rendered audio
      const mixLoud = await engine.analyzeMix({
        durationSeconds: 0.3,
        sampleRate: 8000,
      });
      assert.ok(mixLoud);

      // analyzeMix: silent mock OfflineAudioContext fallback & throwing OfflineAudioContext fallback
      engine.options.offlineAudioContextClass = FakeOfflineAudioContext;
      const mixSilent = await engine.analyzeMix({
        durationSeconds: 0.2,
        sampleRate: 8000,
      });
      assert.ok(mixSilent);

      engine.options.offlineAudioContextClass = class {
        constructor() {
          throw new Error("offline boom");
        }
      };
      const mixErr = await engine.analyzeMix({
        durationSeconds: 0.2,
        sampleRate: 8000,
      });
      assert.ok(mixErr);
      engine.options.offlineAudioContextClass = LoudOfflineAudioContext;

      // exportMidi / importMidi / exportProject (json & dawproject) / saveProject / loadProjectFromFs / listConversations / listConversationFiles
      const expMidi = engine.exportMidi({
        saveToOpfs: true,
        saveToWorkspace: true,
        filename: "song.mid",
      });
      assert.ok(expMidi.bytes > 14);
      await assert.rejects(() =>
        engine.importMidi(expMidi.buffer, {
          targetTrackId: engine.getProject().tracks[0].id,
        }),
      );
      const impMidiFull = engine.importMidi(expMidi.buffer);
      assert.equal(impMidiFull.ok, true);

      const expJson = engine.exportProject({
        format: "json",
        saveToOpfs: true,
        saveToWorkspace: true,
      });
      assert.equal(expJson.format, "json");
      const expDawp = engine.exportProject({
        format: "dawproject",
        saveToOpfs: true,
        saveToWorkspace: true,
      });
      assert.equal(expDawp.format, "dawproject");

      const saveJson = await engine.saveProject({
        format: "json",
        filename: "saved.json",
        download: true,
      });
      assert.equal(saveJson.ok, true);
      const saveDawp = await engine.saveProject({
        format: "dawproject",
        filename: "saved.dawproject",
        download: true,
      });
      assert.equal(saveDawp.ok, true);

      // loadProjectFromFs: missing filename, .json, .dawproject, .mid
      await assert.rejects(
        () => engine.loadProjectFromFs({}),
        /requires a filename/,
      );
      const loadedJson = await engine.loadProjectFromFs({
        filename: "saved.json",
      });
      assert.equal(loadedJson.ok, true);
      const loadedDawp = await engine.loadProjectFromFs({
        filename: "saved.dawproject",
      });
      assert.equal(loadedDawp.ok, true);
      const loadedMid = await engine.loadProjectFromFs({
        filename: "song.mid",
      });
      assert.equal(loadedMid.ok, true);

      // importProjectFile: string, object, Uint8Array JSON, invalid
      assert.equal((await engine.importProjectFile(expJson.content)).ok, true);
      assert.equal(
        (await engine.importProjectFile(JSON.parse(expJson.content))).ok,
        true,
      );
      assert.equal(
        (
          await engine.importProjectFile(
            new TextEncoder().encode(expJson.content),
          )
        ).ok,
        true,
      );
      assert.equal((await engine.importProjectFile(expMidi.buffer)).ok, true);
      await assert.rejects(
        () => engine.importProjectFile(null),
        /Invalid project file content/,
      );

      const files = await engine.listConversationFiles();
      assert.ok(Array.isArray(files));
      const convs = await engine.listConversations();
      assert.ok(Array.isArray(convs));

      // sendCommand shortcuts
      assert.equal((await engine.sendCommand("list_files")).ok, true);
      assert.equal((await engine.sendCommand("list_conversations")).ok, true);
      assert.equal(
        (
          await engine.sendCommand("export_midi", {
            saveToOpfs: false,
            saveToWorkspace: false,
          })
        ).ok,
        true,
      );
      assert.equal(
        (
          await engine.sendCommand("export_project", {
            saveToOpfs: false,
            saveToWorkspace: false,
          })
        ).ok,
        true,
      );
      assert.equal(
        (await engine.sendCommand("save_project", { saveToOpfs: false })).ok,
        true,
      );
      assert.equal(
        (await engine.sendCommand("load_project", { filename: "saved.json" }))
          .ok,
        true,
      );
      assert.equal(
        (await engine.sendCommand("import_project", { filename: "saved.json" }))
          .ok,
        true,
      );
      assert.equal(
        (
          await engine.sendCommand("import_project", {
            content: expJson.content,
          })
        ).ok,
        true,
      );
      assert.equal(
        (await engine.sendCommand("import_midi", { buffer: expMidi.buffer }))
          .ok,
        true,
      );
      assert.equal(
        (
          await engine.sendCommand("bounce", {
            sampleRate: 8000,
            tailSeconds: 0.05,
            saveToOpfs: false,
            saveToWorkspace: false,
          })
        ).ok,
        true,
      );
      assert.equal(
        (
          await engine.sendCommand("bounce_stems", {
            sampleRate: 8000,
            tailSeconds: 0.05,
            bundleZip: false,
            includeMaster: false,
            saveToOpfs: false,
            saveToWorkspace: false,
          })
        ).ok,
        true,
      );
      assert.equal((await engine.sendCommand("play")).ok, true);
      assert.equal((await engine.sendCommand("stop")).ok, true);
      assert.equal((await engine.sendCommand("panic")).ok, true);

      // Recording: stop when not recording
      assert.equal((await engine.stopRecording()).ok, false);

      // MIDI recording
      const synthTrack = engine
        .getProject()
        .tracks.find((t) => t.kind !== "audio");
      const recMidiStart = await engine.startRecording(synthTrack.id);
      assert.equal(recMidiStart.kind, "midi");
      await assert.rejects(
        () => engine.startRecording(synthTrack.id),
        /Already recording/,
      );
      engine.liveNoteOn(synthTrack.id, 60, 0.8);
      engine.liveNoteOff(synthTrack.id, 60);
      const recMidiStop = await engine.stopRecording();
      assert.equal(recMidiStop.ok, true);
      assert.equal(recMidiStop.kind, "midi");

      // Audio recording (new_track + recorded PCM chunks -> creates clip)
      const fakeStream = { getAudioTracks: () => [{ stop() {} }] };
      const recAudStart = await engine.startRecording(null, {
        stream: fakeStream,
        mode: "new_track",
        startBeat: 1,
      });
      assert.equal(recAudStart.ok, true);
      const proc = ctx.processors[ctx.processors.length - 1];
      proc.onaudioprocess({
        inputBuffer: { getChannelData: () => new Float32Array(2048).fill(0.2) },
      });
      const recAudStop = await engine.stopRecording();
      assert.equal(recAudStop.ok, true);
      assert.ok(recAudStop.clipResult);

      // Short audio recording -> ok: false
      const recShort = await engine.startRecording(recAudStart.trackId, {
        stream: fakeStream,
        mode: "append",
      });
      assert.equal(recShort.ok, true);
      const recShortStop = await engine.stopRecording();
      assert.equal(recShortStop.ok, false);
    },
  );
});

test("engine: targeted edge cases (panner-less ctx, wraparound, midClipActive, ffmpeg bounce, OPFS errors, recording fallbacks, live voice updates)", async () => {
  // 1. Panner-less AudioContext + rejecting resume + non-ramp AudioParam + AudioBuffer conversion
  class MinimalAudioContext extends FakeAudioContext {
    constructor() {
      super();
      this.createStereoPanner = undefined;
    }
    async resume() {
      throw new Error("resume blocked");
    }
  }
  const minCtx = new MinimalAudioContext();
  const engine = new DawEngine({
    audioContext: minCtx,
    offlineAudioContextClass: class MinimalOffline extends FakeOfflineAudioContext {
      constructor(ch, len, sr) {
        super(ch, len, sr);
        this.createStereoPanner = undefined;
      }
    },
  });

  // Reset & newProject wrappers
  assert.ok(await engine.resetProject());
  assert.ok(await engine.newProject({ title: "Edge" }));

  // Trigger graph-null previewMetronomeClick & play with fallback gain param (no linear/exponential ramp)
  engine.graph = null;
  const origCreateGain = minCtx.createGain.bind(minCtx);
  minCtx.createGain = () => {
    const g = origCreateGain();
    g.gain.linearRampToValueAtTime = undefined;
    g.gain.exponentialRampToValueAtTime = undefined;
    g.gain.setTargetAtTime = undefined;
    return g;
  };
  await engine.previewMetronomeClick(true);
  minCtx.createGain = origCreateGain;
  engine.graph = null;
  await engine.play();
  await engine.sendCommand("reset_project"); // stops while playing

  // _rampAudioParam without setTargetAtTime
  const setEvents = [];
  engine._rampAudioParam(
    { setValueAtTime: (v, t) => setEvents.push([v, t]) },
    0.5,
    1.0,
  );
  assert.equal(setEvents.length, 1);

  // loadSample with AudioBuffer-like object + _channelsToAudioBuffer without ctx
  const abLike = {
    numberOfChannels: 1,
    length: 100,
    sampleRate: 8000,
    duration: 100 / 8000,
    getChannelData: () => new Float32Array(100),
  };
  const abInfo = await engine.loadSample("ab_like", abLike);
  assert.equal(abInfo.sampleRate, 8000);

  const noCtxEng = new DawEngine({ audioContext: null });
  const noCtxBuf = noCtxEng._channelsToAudioBuffer(
    [new Float32Array([0.1, 0.2])],
    8000,
  );
  assert.equal(noCtxBuf.getChannelData(0).length, 2);

  // _ensurePlayableAudioBuffer with mocked global AudioBuffer
  class MockAudioBuffer {}
  await withGlobals({ AudioBuffer: MockAudioBuffer }, async () => {
    const native = engine._ensurePlayableAudioBuffer(minCtx, abLike, "ab_like");
    assert.ok(native);
  });

  // Live notes: rejecting resume, stop-only voice (no release), midiOutput enabled, updateParams, apply_preset voice stop, multi-track capture buffer
  const trk1 = engine.getProject().tracks[0];
  const trk2 =
    engine.getProject().tracks[1] ||
    (await engine.sendCommand("add_track", { kind: "synth", name: "T2" }));
  const trk2Id = trk2.id || trk2.trackId;
  const p = engine.getProject();
  p.tracks[0].midiOutput = { enabled: true, deviceId: "out1", channel: 1 };
  engine.project.set(p);

  let sentOn = 0;
  let sentOff = 0;
  engine.midi.sendNoteOn = () => {
    sentOn++;
    return true;
  };
  engine.midi.sendNoteOff = () => {
    sentOff++;
    return true;
  };

  minCtx.state = "suspended";
  engine.previewNote(trk1.id, 60);
  engine.liveNoteOn(trk1.id, 60, 0.8);
  assert.ok(sentOn >= 1);

  // Inject a stop-only voice + updateParams voice
  let stopCalled = 0;
  let paramsUpdated = 0;
  const fakeVoice = {
    trackId: trk1.id,
    stop: () => {
      stopCalled++;
    },
    disconnect: () => {},
    updateParams: () => {
      paramsUpdated++;
    },
  };
  engine._liveVoices.set(`${trk1.id}:60`, fakeVoice);
  engine._activeVoices.add(fakeVoice);
  engine.setLiveTrackParam(trk1.id, { params: { cutoff: 800 } });
  assert.equal(paramsUpdated, 1);

  // Re-trigger hits existing.stop (no release)
  engine.liveNoteOn(trk1.id, 60, 0.9);
  assert.equal(stopCalled, 1);

  // liveNoteOff hits voice.stop (no release) and midi.sendNoteOff
  engine._liveVoices.set(`${trk1.id}:60`, {
    stop: () => {
      stopCalled++;
    },
  });
  engine.liveNoteOff(trk1.id, 60);
  assert.equal(stopCalled, 2);
  assert.ok(sentOff >= 1);

  // apply_preset stops active voice on track
  engine._activeVoices.add(fakeVoice);
  await engine.sendCommand("apply_preset", {
    trackId: trk1.id,
    preset: "clean-808",
  });

  // Multi-track capture buffer -> commitCapturedMidi filters remaining track
  engine._recordCaptureEvent({
    type: "on",
    trackId: trk2Id,
    pitch: 64,
    velocity: 0.8,
    ppqn: 0,
    timeMs: 10,
  });
  engine._recordCaptureEvent({
    type: "off",
    trackId: trk2Id,
    pitch: 64,
    velocity: 0,
    ppqn: 240,
    timeMs: 200,
  });
  await engine.commitCapturedMidi(trk1.id);

  // Scheduler wraparound & midClipActive & uncached clip & playbackRate/detune
  const audRes = await engine.sendCommand("add_track", {
    kind: "audio",
    name: "WrapAudio",
  });
  await engine.sendCommand("add_audio_clip", {
    trackId: audRes.trackId,
    clip: {
      name: "Uncached",
      sample: "missing_key",
      time: 0,
      duration: 4,
      playbackRate: 1.25,
      detune: 50,
    },
  });
  await engine.sendCommand("set_metronome", { enabled: true });
  await engine.sendCommand("set_automation", {
    trackId: trk1.id,
    param: "cutoff",
    points: [
      { time: 0, value: 500 },
      { time: 4, value: 1500 },
    ],
  });

  // Trigger midClipActive by starting at beat 1 (ppqn 960) inside clip [0..4 beats]
  engine.seek(960);
  await engine.play();
  // Force wraparound window (schedStart > schedEnd)
  minCtx.currentTime = 1.95;
  engine._scheduledUntilUnwrapped = 3800;
  engine._onClockTick();
  await engine.stop();

  // bounce with trimSilence + format: "mp3" via mocked ffmpegLoader + OPFS error paths
  const bMp3 = await engine.bounce({
    sampleRate: 8000,
    tailSeconds: 0.2,
    trimSilence: true,
    format: "mp3",
    saveToOpfs: false,
    saveToWorkspace: false,
    ffmpegLoader: async () => ({
      writeFile: async () => {},
      exec: async () => 0,
      readFile: async () => new Uint8Array([0xff, 0xfb, 0x90, 0x00]),
      deleteFile: async () => {},
      on: () => {},
      off: () => {},
    }),
  });
  assert.equal(bMp3.format, "mp3");

  // bounceStems with trimSilence (silent offline ctx trims tail)
  const stemsTrim = await engine.bounceStems({
    sampleRate: 8000,
    tailSeconds: 0.2,
    trimSilence: true,
    saveToOpfs: false,
    saveToWorkspace: false,
  });
  assert.ok(stemsTrim.stems.length > 0);

  // Failing OPFS error paths in bounce, bounceStems, exportMidi
  await withGlobals(
    {
      navigator: {
        storage: {
          getDirectory: async () => {
            throw new Error("OPFS denied");
          },
        },
      },
    },
    async () => {
      await assert.rejects(() =>
        engine.bounce({
          sampleRate: 8000,
          tailSeconds: 0.05,
          saveToOpfs: true,
          saveToWorkspace: false,
        }),
      );
      await assert.rejects(() =>
        engine.bounceStems({
          sampleRate: 8000,
          tailSeconds: 0.05,
          saveToOpfs: true,
          saveToWorkspace: false,
        }),
      );
    },
  );

  // sendCommand("import_audio") with atob undefined (Buffer fallback)
  const wavBytes = buildPcmWav({
    sampleRate: 8000,
    bitDepth: 16,
    samples: [0.3, -0.3, 0.2, -0.2],
  });
  await withGlobals({ atob: undefined }, async () => {
    const imp = await engine.sendCommand("import_audio", {
      trackId: audRes.trackId,
      data: Buffer.from(wavBytes).toString("base64"),
      name: "buf_b64.wav",
    });
    assert.equal(imp.ok, true);
  });

  // Recording fallback paths: selectedTrackId=null -> armed track -> first audio track, disarm other audio tracks, stopRecording with _recorder=null
  minCtx.resume = async () => {
    minCtx.state = "running";
  };
  const audRes2 = await engine.sendCommand("add_track", {
    kind: "audio",
    name: "Audio2",
  });
  await engine.sendCommand("set_track_record_arm", {
    trackId: audRes.trackId,
    armed: true,
  });
  engine.selectedTrackId.set(null);
  const fakeStream = { getAudioTracks: () => [{ stop() {} }] };
  const recArmed = await engine.startRecording(null, { stream: fakeStream });
  assert.equal(recArmed.trackId, audRes.trackId);
  await engine.stopRecording();

  // Now disarm audRes and start on audRes2 so other audio track disarming and first-audio-track fallback are hit
  await engine.sendCommand("set_track_record_arm", {
    trackId: audRes.trackId,
    armed: false,
  });
  engine.selectedTrackId.set(null);
  const recFirstAud = await engine.startRecording(null, { stream: fakeStream });
  assert.equal(recFirstAud.trackId, audRes.trackId);
  await engine.stopRecording();

  // Start on audRes2 while audRes is armed -> disarms audRes
  await engine.sendCommand("set_track_record_arm", {
    trackId: audRes.trackId,
    armed: true,
  });
  await engine.startRecording(audRes2.trackId, { stream: fakeStream });
  // Simulate _recorder = null edge
  engine._recorder = null;
  const noRecRes = await engine.stopRecording();
  assert.equal(noRecRes.ok, false);
  engine._recording = false;
  await engine.stop();
});
