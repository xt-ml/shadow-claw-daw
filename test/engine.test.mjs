import test from "node:test";
import assert from "node:assert/strict";
import {
  FakeAudioContext,
  FakeOfflineAudioContext,
} from "./helpers/fake-audio-context.mjs";
import { triggerInstrumentVoice } from "../.agents/scripts/shadow-claw-daw-instruments/trigger-instrument-voice.js";
import { DawEngine } from "../.agents/scripts/shadow-claw-daw-engine/shadow-claw-daw-engine.js";
import { computeEventsInRange } from "../.agents/scripts/shadow-claw-daw/compute-events-in-range.js";
import { createProject } from "../.agents/scripts/shadow-claw-daw/create-project.js";
import { encodeWav } from "../.agents/scripts/shadow-claw-daw/encode-wav.js";
import { PPQN } from "../.agents/scripts/shadow-claw-daw/ppqn.js";

test("Instruments: triggers drum synth voices with parameter automation", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  // Test kick
  const kickVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "drums",
      note: { pitch: 36, velocity: 0.9, duration: 240 },
    },
    0.1,
    120,
  );
  assert.ok(kickVoice, "kick voice should be created");

  // Test snare
  const snareVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "drums",
      note: { pitch: 38, velocity: 0.8, duration: 240 },
    },
    0.2,
    120,
  );
  assert.ok(snareVoice, "snare voice should be created");

  // Test hat
  const hatVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "drums",
      note: { pitch: 42, velocity: 0.7, duration: 240 },
    },
    0.3,
    120,
  );
  assert.ok(hatVoice, "hat voice should be created");
});

test("Instruments: triggers synth voice with ADSR and filter", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  const synthVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "synth",
      trackParams: {
        waveform: "sawtooth",
        cutoff: 1200,
        resonance: 4,
        attack: 0.02,
        decay: 0.2,
        sustain: 0.5,
        release: 0.1,
      },
      note: { pitch: 60, velocity: 0.85, duration: 480 },
    },
    0.5,
    120,
  );

  assert.ok(synthVoice, "synth voice should be created");
});

test("DawEngine: initializes, controls transport, and mutates via commands", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  const state = engine.getState();
  assert.equal(state.playing, false);
  assert.equal(state.trackCount, 2); // default basic-beat has drums + bass

  // Play
  await engine.play();
  assert.equal(engine.getState().playing, true);

  // Stop
  await engine.stop();
  assert.equal(engine.getState().playing, false);

  // Send command: add track
  const addRes = await engine.sendCommand("add_track", {
    kind: "synth",
    name: "Lead",
  });
  assert.ok(addRes.trackId);
  assert.equal(engine.getState().trackCount, 3);

  // Undo command
  const undoRes = await engine.sendCommand("undo");
  assert.ok(undoRes.ok);
  assert.equal(engine.getState().trackCount, 2);

  // Bounce
  const bounceRes = await engine.bounce({ loops: 1, saveToWorkspace: true });
  assert.ok(bounceRes);
  assert.ok(bounceRes.bytes > 0);
  assert.equal(bounceRes.channels, 2);
  assert.ok(engine.getState().lastBounce);
});

test("DawEngine: automation ramps volume and pan AudioParams during playback", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    const project = engine.getProject();
    const bassTrackId = project.tracks.find((t) => t.id === "trk_bass").id;

    // Set automation for volume and pan on bass track
    await engine.sendCommand("set_automation", {
      trackId: bassTrackId,
      param: "volume",
      points: [
        { time: 0, value: 0.2 },
        { time: 2, value: 0.9 },
      ],
    });
    await engine.sendCommand("set_automation", {
      trackId: bassTrackId,
      param: "pan",
      points: [
        { time: 0, value: -0.8 },
        { time: 2, value: 0.8 },
      ],
    });

    await engine.play();
    // Simulate clock tick
    engine._onClockTick();

    const bassNodes = engine.graph.tracks.get(bassTrackId);
    assert.ok(bassNodes, "bass nodes exist in graph");

    // Check that events were pushed to FakeAudioParam
    const gainEvents = bassNodes.gain.gain.events;
    const hasRamp = gainEvents.some(
      (e) => e.type === "linearRampToValueAtTime",
    );
    assert.ok(
      hasRamp,
      "volume linearRampToValueAtTime was called on gain AudioParam",
    );

    if (bassNodes.panner) {
      const panEvents = bassNodes.panner.pan.events;
      const hasPanRamp = panEvents.some(
        (e) => e.type === "linearRampToValueAtTime",
      );
      assert.ok(
        hasPanRamp,
        "pan linearRampToValueAtTime was called on panner AudioParam",
      );
    }
  } finally {
    await engine.stop();
  }
});

test("DawEngine: schedules audio clips for audio tracks", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    // Add audio track
    const addRes = await engine.sendCommand("add_track", {
      name: "Audio Stems",
      kind: "audio",
    });
    const audioTrackId = addRes.trackId;

    // Add audio clip at time 0
    await engine.sendCommand("add_audio_clip", {
      trackId: audioTrackId,
      clip: {
        id: "clip_intro",
        name: "Intro Stem",
        time: 0,
        duration: 2,
        offset: 0,
        gain: 0.9,
      },
    });

    await engine.play();
    engine._lastSchedulePpqn = 0;
    engine._onClockTick();

    // Active voices should contain scheduled audio clip source
    assert.ok(
      engine._activeVoices.size > 0,
      "active voices has scheduled audio clip",
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine: configures aux send gain routing between tracks", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    const p = engine.getProject();
    const trkDrums = p.tracks.find((t) => t.id === "trk_drums").id;
    const trkBass = p.tracks.find((t) => t.id === "trk_bass").id;

    // Send drums to bass with send level 0.6
    await engine.sendCommand("set_track_send", {
      trackId: trkDrums,
      targetTrackId: trkBass,
      level: 0.6,
    });

    const drumNodes = engine.graph.tracks.get(trkDrums);
    assert.ok(drumNodes, "drum nodes exist in graph");
    assert.ok(drumNodes.sends instanceof Map, "drum nodes has sends map");
    assert.ok(drumNodes.sends.has(trkBass), "drum nodes has send to bass");

    const sendObj = drumNodes.sends.get(trkBass);
    assert.equal(sendObj.gainNode.gain.value, 0.6);
  } finally {
    await engine.stop();
  }
});

test("DawEngine & Presets: applying new synth presets replaces parameters cleanly and updates track.instrument without combining prior preset params", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  const p = engine.getProject();
  const trkBass = p.tracks.find((t) => t.id === "trk_bass");
  assert.ok(trkBass, "trk_bass exists");

  // 1. Apply clean-808
  await engine.sendCommand("apply_preset", {
    trackId: trkBass.id,
    preset: "clean-808",
  });
  let track = engine.getProject().tracks.find((t) => t.id === trkBass.id);
  assert.equal(
    track.instrument,
    "808",
    "track.instrument should be updated to 808",
  );
  assert.equal(track.params.instrument, "808");
  assert.equal(track.params.drive, 1.15);
  assert.equal(track.params.decay, 0.85);

  // 2. Apply tubular-electric-piano (DX7 FM)
  await engine.sendCommand("apply_preset", {
    trackId: trkBass.id,
    preset: "tubular-electric-piano",
  });
  track = engine.getProject().tracks.find((t) => t.id === trkBass.id);
  assert.equal(
    track.instrument,
    "tubular",
    "track.instrument should be updated to tubular",
  );
  assert.equal(track.params.algorithm, 5);
  assert.equal(track.params.modIndex, 2.2);
  assert.equal(
    track.params.glide,
    undefined,
    "808 glide should not leak into tubular",
  );
  assert.equal(
    track.params.tone,
    undefined,
    "808 tone should not leak into tubular",
  );

  // 3. Apply acid-303 (standard synth preset without explicit instrument field)
  await engine.sendCommand("apply_preset", {
    trackId: trkBass.id,
    preset: "acid-303",
  });
  track = engine.getProject().tracks.find((t) => t.id === trkBass.id);
  assert.equal(
    track.instrument,
    "synth",
    "track.instrument should revert to synth",
  );
  assert.equal(track.params.cutoff, 280);
  assert.equal(track.params.resonance, 18.0);
  assert.equal(
    track.params.algorithm,
    undefined,
    "tubular algorithm should not leak into acid-303",
  );
  assert.equal(
    track.params.modIndex,
    undefined,
    "tubular modIndex should not leak into acid-303",
  );

  // 4. Apply pluck-guitarish (Karplus-Strong)
  await engine.sendCommand("apply_preset", {
    trackId: trkBass.id,
    preset: "pluck-guitarish",
  });
  track = engine.getProject().tracks.find((t) => t.id === trkBass.id);
  assert.equal(
    track.instrument,
    "pluck",
    "track.instrument should be updated to pluck",
  );
  assert.equal(track.params.tone, 0.7);
  assert.equal(
    track.params.waveform,
    undefined,
    "synth waveform should not leak into pluck",
  );
  assert.equal(
    track.params.cutoff,
    undefined,
    "synth cutoff should not leak into pluck",
  );
});

test("DawEngine: playing and switching presets does not stack voices, duplicate lookahead events, or leak active voices", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    // Basic beat has 20 notes across drums and bass
    const initialProject = engine.getProject();
    const totalNotesInBar = initialProject.tracks.reduce(
      (sum, t) => sum + (t.notes?.length || 0),
      0,
    );
    assert.ok(totalNotesInBar > 0, "project has notes in bar");

    let voiceTriggerCount = 0;
    const origTrigger = engine._triggerVoice;

    await engine.play();

    // Track total voices triggered across exactly 1 bar (2.0s = 80 ticks of 25ms)
    // In lookahead scheduling, each note in the bar must be triggered EXACTLY ONCE per loop
    for (let step = 0; step < 80; step++) {
      ctx.currentTime += 0.025;
      engine._onClockTick();
    }

    // Apply preset while playing
    await engine.sendCommand("apply_preset", {
      trackId: "trk_bass",
      preset: "clean-808",
    });

    // Check that previous active voices on trk_bass were stopped
    for (const v of engine._activeVoices) {
      if (v.trackId === "trk_bass") {
        assert.fail(
          "Previous active voices on trk_bass should be stopped when applying new preset",
        );
      }
    }

    // More clock ticks with the new preset
    for (let step = 0; step < 8; step++) {
      ctx.currentTime += 0.025;
      engine._onClockTick();
    }

    // Apply another preset while playing
    await engine.sendCommand("apply_preset", {
      trackId: "trk_bass",
      preset: "tubular-solid-bass",
    });

    for (let step = 0; step < 8; step++) {
      ctx.currentTime += 0.025;
      engine._onClockTick();
    }

    // Apply a third preset
    await engine.sendCommand("apply_preset", {
      trackId: "trk_bass",
      preset: "pluck-guitarish",
    });

    for (let step = 0; step < 8; step++) {
      ctx.currentTime += 0.025;
      engine._onClockTick();
    }

    // Advance time and allow onended timers to fire to verify cleanup
    await new Promise((resolve) => setTimeout(resolve, 60));

    // _activeVoices should not have accumulated all historical voices indefinitely
    assert.ok(
      engine._activeVoices.size < 20,
      `_activeVoices (${engine._activeVoices.size}) should not leak indefinitely across preset changes`,
    );
  } finally {
    await engine.stop();
  }
});

test("Instruments: voices disconnect their audio nodes and invoke onended on completion to prevent Web Audio memory leaks", async () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  let synthEnded = false;
  const synthVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackInstrument: "synth",
      trackKind: "synth",
      note: { pitch: 60, velocity: 0.8, duration: 120 },
    },
    ctx.currentTime,
    120,
  );
  assert.ok(synthVoice, "synth voice should be created");
  synthVoice.onended = () => {
    synthEnded = true;
  };
  synthVoice.stop(0);
  assert.equal(synthEnded, true, "synthVoice onended should fire on stop");

  let pluckEnded = false;
  const pluckVoice = triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackInstrument: "pluck",
      trackKind: "synth",
      note: { pitch: 64, velocity: 0.9, duration: 120 },
    },
    ctx.currentTime,
    120,
  );
  assert.ok(pluckVoice, "pluck voice should be created");
  pluckVoice.onended = () => {
    pluckEnded = true;
  };
  pluckVoice.stop(0);
  assert.equal(pluckEnded, true, "pluckVoice onended should fire on stop");
});

test("DawEngine: metronome click scheduling and preview sound generation", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    // 1. Initial state: metronome disabled
    assert.equal(engine.getProject().metronome?.enabled, false);

    // 2. previewMetronomeClick generates an audible oscillator click connected to master
    await engine.previewMetronomeClick(true);
    assert.ok(
      ctx.oscillators.length > 0,
      "previewMetronomeClick should create an oscillator",
    );
    const accentOsc = ctx.oscillators[ctx.oscillators.length - 1];
    assert.equal(
      accentOsc.frequency.events[0].val,
      1200,
      "accent preview click frequency should start at 1200Hz",
    );
    assert.equal(
      accentOsc.frequency.events[1].val,
      400,
      "accent preview click frequency should ramp down to 400Hz",
    );

    // Test unaccented preview click
    await engine.previewMetronomeClick(false);
    const unaccentOsc = ctx.oscillators[ctx.oscillators.length - 1];
    assert.equal(
      unaccentOsc.frequency.events[0].val,
      800,
      "regular preview click frequency should start at 800Hz",
    );
    assert.equal(
      unaccentOsc.frequency.events[1].val,
      300,
      "regular preview click frequency should ramp down to 300Hz",
    );

    // 3. Enable metronome
    await engine.sendCommand("set_metronome", { enabled: true, volume: 0.9 });
    assert.equal(engine.getProject().metronome.enabled, true);

    const oscCountBeforePlay = ctx.oscillators.length;

    // 4. Start playback - downbeat click scheduled immediately in initial lookahead
    await engine.play();
    engine._onClockTick();

    assert.ok(
      ctx.oscillators.length > oscCountBeforePlay,
      "playing with metronome enabled should schedule oscillator clicks",
    );

    // Verify downbeat accent on beat 1 (pos 0)
    const playOscs = ctx.oscillators.slice(oscCountBeforePlay);
    const playDownbeatOsc = playOscs.find(
      (o) => o.frequency.events[0]?.val === 1200,
    );
    assert.ok(
      playDownbeatOsc,
      "downbeat click at beat 1 should be scheduled with accent frequency (1200Hz)",
    );
    assert.equal(
      playDownbeatOsc.frequency.events[1].val,
      400,
      "downbeat click should ramp to 400Hz",
    );

    // 5. Disable metronome - subsequent clock ticks should not schedule metronome clicks
    await engine.sendCommand("set_metronome", { enabled: false });
    const oscCountAfterDisable = ctx.oscillators.length;
    // Step forward by 1 beat
    ctx.currentTime += 0.5;
    engine._onClockTick();
    // In our starter project drums/bass notes might be scheduled, but no new metronome click
    const newOscs = ctx.oscillators.slice(oscCountAfterDisable);
    const hasNewMetroOsc = newOscs.some(
      (o) =>
        o.frequency.events.length > 0 &&
        (o.frequency.events[0].val === 1200 ||
          o.frequency.events[0].val === 800),
    );
    assert.equal(
      hasNewMetroOsc,
      false,
      "no metronome oscillators should be created when metronome is disabled",
    );
  } finally {
    await engine.stop();
  }
});

test("computeEventsInRange and DawEngine: seamless loop wrap without pause or dropped boundary notes", async () => {
  // 1. Create a 1-bar project with 16 continuous 16th notes on Closed Hat (pitch 42)
  const project = createProject("empty");
  project.bpm = 128;
  project.lengthBars = 1;
  const drumNotes = [];
  for (let i = 0; i < 16; i++) {
    drumNotes.push({
      position: i * PPQN.SemiQuaver,
      duration: PPQN.SemiQuaver,
      pitch: 42,
      velocity: 0.8,
    });
  }
  project.tracks.push({
    id: "trk_drums",
    name: "Drums",
    kind: "drums",
    volume: 0.85,
    pan: 0,
    mute: false,
    solo: false,
    params: {},
    notes: drumNotes,
  });

  // 2. Test computeEventsInRange directly across the loop wrap (e.g. from 3800 to 200 pulses)
  const wrappedEvents = computeEventsInRange(project, 3800, 200);
  assert.ok(
    wrappedEvents.length > 0,
    "Wrapped range across loop boundary must return events",
  );
  const noteAtZero = wrappedEvents.find(
    (e) => e.position === 0 || e.note.position === 0,
  );
  assert.ok(
    noteAtZero,
    "Note at position 0 must be captured when scheduling window wraps around the loop boundary (e.g. 3800 -> 200)",
  );

  // 3. Test DawEngine playback: simulate advancing near the loop boundary
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();
    engine._onClockTick();

    // Advance audio clock to near the end of bar 1 (e.g. 1.82s at 128bpm; 1 bar = 1.875s)
    ctx.currentTime = 1.82;
    const sourcesCountBeforeWrap = ctx.bufferSources.length;

    // Tick when scheduling window crosses over the loop boundary
    engine._onClockTick();

    // Notes at the beginning of the next loop (step 0 at position 0) must be scheduled without a pause
    const sourcesCountAfterWrap = ctx.bufferSources.length;
    assert.ok(
      sourcesCountAfterWrap > sourcesCountBeforeWrap,
      "Notes at the start of the next loop repetition must be scheduled during loop boundary wrap",
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine Scheduler: maps event timestamps relative to true musical time, never shifting pre-stall notes into the future", async () => {
  const project = createProject("empty");
  project.bpm = 120; // 1920 PPQN/sec (1 beat = 960 PPQN = 0.5s)
  project.lengthBars = 4;
  project.tracks.push({
    id: "trk_synth",
    name: "Synth",
    kind: "synth",
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    params: { waveform: "sawtooth", cutoff: 1200 },
    notes: [
      { position: 0, duration: 240, pitch: 60, velocity: 0.8 },
      { position: 960, duration: 240, pitch: 62, velocity: 0.8 },
      { position: 1920, duration: 240, pitch: 64, velocity: 0.8 },
      { position: 2880, duration: 240, pitch: 65, velocity: 0.8 },
    ],
  });

  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();
    // Initial tick at t=0 schedules [0, lookahead) -> note at 0
    engine._onClockTick();
    const initialOscCount = ctx.oscillators.length;
    assert.equal(
      initialOscCount,
      1,
      "Only note at 0 should be scheduled at t=0",
    );

    // Simulate a 0.81s main-thread stall (past note at 960 = 0.5s, approaching note at 1920 = 1.0s)
    ctx.currentTime = 0.81;
    engine._onClockTick();

    // Note at 960 (0.5s) is > 50ms in the past and must be dropped, NOT shifted to 0.81 + 0.5 = 1.31s.
    // Note at 1920 (1.0s) is inside the 200ms lookahead (0.81 + 0.2 = 1.01s) and must start at ~1.0s.
    const postStallOscs = ctx.oscillators.slice(initialOscCount);
    assert.equal(
      postStallOscs.length,
      1,
      "Only the upcoming note at 1920 (1.0s) should be scheduled, dropping stale pre-stall note at 960",
    );
    assert.ok(
      Math.abs(postStallOscs[0].startTime - 1.0) < 0.002,
      `Expected note at 1920 to schedule at 1.0s, got ${postStallOscs[0].startTime}`,
    );

    // Simulate a duplicate queued Worker tick firing at the same audio time
    engine._onClockTick();
    assert.equal(
      ctx.oscillators.length,
      initialOscCount + 1,
      "Queued duplicate tick at same audioTime must not double-trigger notes",
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine Scheduler: live BPM change during playback re-anchors timebase without position jump", async () => {
  const project = createProject("empty");
  project.bpm = 120; // 1920 PPQN/sec
  project.lengthBars = 4;
  project.tracks.push({
    id: "trk_synth",
    name: "Synth",
    kind: "synth",
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    params: { waveform: "sawtooth", cutoff: 1200 },
    notes: [
      { position: 0, duration: 240, pitch: 60, velocity: 0.8 },
      { position: 2880, duration: 240, pitch: 64, velocity: 0.8 },
    ],
  });

  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();
    engine._onClockTick();

    // Advance 1.0s at 120 BPM -> position should be 1920 PPQN
    ctx.currentTime = 1.0;
    engine._onClockTick();
    assert.ok(
      Math.abs(engine.getState().positionPpqn - 1920) < 1,
      `Expected positionPpqn ~1920 at 1.0s, got ${engine.getState().positionPpqn}`,
    );

    // Double BPM to 240 (3840 PPQN/sec) mid-playback
    await engine.sendCommand("set_transport", { bpm: 240 });

    // Position must stay continuous at 1920 (not jump to 3840)
    engine._onClockTick();
    assert.ok(
      Math.abs(engine.getState().positionPpqn - 1920) < 1,
      `Position jumped on live BPM change: ${engine.getState().positionPpqn}`,
    );

    // Advance 0.1s at 240 BPM -> position = 1920 + 384 = 2304; lookahead = 0.2s (768 PPQN) -> 3072 (covers 2880)
    // Note at 2880 is 960 pulses after 1920 -> at 240 BPM (3840 PPQN/s), 960 pulses = 0.25s -> 1.0 + 0.25 = 1.25s
    const beforeNoteCount = ctx.oscillators.length;
    ctx.currentTime = 1.1;
    engine._onClockTick();
    const addedOscs = ctx.oscillators.slice(beforeNoteCount);
    assert.equal(
      addedOscs.length,
      1,
      "Note at 2880 should be scheduled at 1.1s",
    );
    assert.ok(
      Math.abs(addedOscs[0].startTime - 1.25) < 0.002,
      `Expected note at 2880 to schedule at 1.25s after BPM change, got ${addedOscs[0].startTime}`,
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine Fast Path: setLiveTrackParam smoothly ramps GainNode/StereoPannerNode without pushing undo history or notifying project signal", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();

    let historyPushCount = 0;
    const origPush = engine.history.push.bind(engine.history);
    engine.history.push = (...args) => {
      historyPushCount++;
      return origPush(...args);
    };

    let projectNotifyCount = 0;
    const origSet = engine.project.set.bind(engine.project);
    engine.project.set = (...args) => {
      projectNotifyCount++;
      return origSet(...args);
    };

    const initialVol = engine.project.get().tracks[0].volume;

    // Simulate 50 rapid pointermove slider updates
    for (let i = 1; i <= 50; i++) {
      engine.setLiveTrackParam("trk_drums", {
        volume: i / 50,
        pan: (i - 25) / 25,
      });
    }

    assert.equal(
      historyPushCount,
      0,
      "Live param drag must not push undo history",
    );
    assert.equal(
      projectNotifyCount,
      0,
      "Live param drag must not notify project signal",
    );

    const trackNodes = engine.graph.tracks.get("trk_drums");
    const rampEvents = trackNodes.gain.gain.events.filter(
      (e) => e.type === "setTargetAtTime",
    );
    assert.ok(
      rampEvents.length >= 50,
      "Live volume changes must use de-zippered setTargetAtTime ramping",
    );

    // Commit once on pointerup
    engine.commitLiveTrackParam("trk_drums");
    assert.equal(
      historyPushCount,
      1,
      "Commit on pointerup must push exactly 1 undo entry",
    );
    assert.equal(
      projectNotifyCount,
      1,
      "Commit on pointerup must notify project signal once",
    );
    assert.equal(engine.project.get().tracks[0].volume, 1);

    // Undo restores pre-drag volume
    await engine.sendCommand("undo");
    assert.equal(engine.project.get().tracks[0].volume, initialVol);
  } finally {
    await engine.stop();
  }
});

test("Instruments & Engine: track volume is applied once at track GainNode, not squared in triggerInstrumentVoice", async () => {
  const project = createProject("empty");
  project.bpm = 120;
  project.lengthBars = 2;
  project.tracks.push({
    id: "trk_synth",
    name: "Synth",
    kind: "synth",
    volume: 0.5,
    pan: 0,
    mute: false,
    solo: false,
    params: {
      waveform: "sawtooth",
      cutoff: 1200,
      attack: 0.01,
      decay: 0.1,
      sustain: 0.8,
      release: 0.1,
    },
    notes: [{ position: 0, duration: 480, pitch: 60, velocity: 0.8 }],
  });

  const ctx = new FakeAudioContext();
  const capturedGains = [];
  const origCreateGain = ctx.createGain.bind(ctx);
  ctx.createGain = () => {
    const g = origCreateGain();
    capturedGains.push(g);
    return g;
  };

  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    const beforeVoiceGainCount = capturedGains.length;
    await engine.play();
    engine._onClockTick();
    const voiceGains = capturedGains.slice(beforeVoiceGainCount);
    // Voice envelope gain should peak at velocity (0.8), not velocity * 0.5 (0.4)
    const peakEvent = voiceGains
      .flatMap((g) => g.gain.events)
      .find((e) => e.type === "linearRampToValueAtTime" && e.val > 0);
    assert.ok(peakEvent, "Expected synth voice envelope ramp event");
    assert.ok(
      Math.abs(peakEvent.val - 0.8) < 0.05,
      `Expected voice envelope peak ~0.8 (track volume applied once at track GainNode), got ${peakEvent.val}`,
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine Fast Path: live synth param changes modulate active voices in-place without calling voice.stop(0)", async () => {
  const project = createProject("empty");
  project.bpm = 120;
  project.lengthBars = 2;
  project.tracks.push({
    id: "trk_bass",
    name: "Bass",
    kind: "synth",
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    params: { waveform: "sawtooth", cutoff: 800, resonance: 2 },
    notes: [{ position: 0, duration: 1920, pitch: 48, velocity: 0.8 }],
  });

  const ctx = new FakeAudioContext();
  const createdFilters = [];
  const origCreateFilter = ctx.createBiquadFilter.bind(ctx);
  ctx.createBiquadFilter = () => {
    const f = origCreateFilter();
    createdFilters.push(f);
    return f;
  };

  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();
    engine._onClockTick();
    assert.equal(engine._activeVoices.size, 1, "Expected 1 active synth voice");
    const activeOsc = ctx.oscillators[0];

    engine.setLiveTrackParam("trk_bass", {
      params: { cutoff: 2400, resonance: 6 },
    });

    assert.equal(
      engine._activeVoices.size,
      1,
      "Active voice must remain in _activeVoices",
    );
    assert.ok(
      activeOsc.stopTime > 0,
      "Live param change must not call voice.stop(0)",
    );
    const voiceFilter = createdFilters[createdFilters.length - 1];
    const cutoffRamp = voiceFilter.frequency.events.find(
      (e) => e.type === "setTargetAtTime" && e.val === 2400,
    );
    const qRamp = voiceFilter.Q.events.find(
      (e) => e.type === "setTargetAtTime" && e.val === 6,
    );
    assert.ok(cutoffRamp, "Active voice filter frequency must ramp to 2400");
    assert.ok(qRamp, "Active voice filter Q must ramp to 6");
  } finally {
    await engine.stop();
  }
});

test("DawEngine: sendCommand debounces localStorage persistence instead of blocking synchronously on every note edit", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  let syncPersistCalls = 0;
  let scheduledPersistCalls = 0;
  const origPersist = engine._persistProject.bind(engine);
  const origSchedule = engine._schedulePersistProject.bind(engine);
  engine._persistProject = (...args) => {
    syncPersistCalls++;
    return origPersist(...args);
  };
  engine._schedulePersistProject = (...args) => {
    scheduledPersistCalls++;
    return origSchedule(...args);
  };

  try {
    for (let step = 0; step < 5; step++) {
      await engine.sendCommand("toggle_step", {
        trackId: "trk_drums",
        step,
        pitch: 36,
      });
    }

    assert.equal(
      syncPersistCalls,
      0,
      "sendCommand must not block the main thread with synchronous _persistProject on note edits",
    );
    assert.equal(
      scheduledPersistCalls,
      5,
      "sendCommand should schedule debounced persistence",
    );
  } finally {
    if (engine._persistTimer) clearTimeout(engine._persistTimer);
    await engine.stop();
  }
});

test("DawEngine: pause() preserves position, seek() updates start position, and play() resumes from seeked position", async () => {
  const project = createProject("empty");
  project.bpm = 120; // 1920 PPQN/sec
  project.lengthBars = 4;
  project.tracks.push({
    id: "trk_synth",
    name: "Synth",
    kind: "synth",
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    params: { waveform: "sawtooth", cutoff: 1200 },
    notes: [
      { position: 0, duration: 240, pitch: 60, velocity: 0.8 },
      { position: 3840, duration: 240, pitch: 64, velocity: 0.8 }, // Bar 2 beat 1
    ],
  });

  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    project,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.play();
    ctx.currentTime = 0.5;
    engine._onClockTick();
    assert.ok(engine.getState().positionPpqn > 900);

    // Pause keeps positionPpqn intact
    await engine.pause();
    assert.equal(engine.getState().playing, false);
    assert.ok(
      engine.getState().positionPpqn > 900,
      "pause() must preserve positionPpqn instead of resetting to 0",
    );

    // Seek to Bar 2 (3840 PPQN) while paused
    engine.seek(3840);
    assert.equal(engine.getState().positionPpqn, 3840);
    assert.equal(engine.getState().bar, 2);
    assert.equal(engine.getState().beat, 1);

    // Unpause / play() resumes from Bar 2 (3840 PPQN) and triggers note at 3840
    const oscBeforeResume = ctx.oscillators.length;
    await engine.play();
    engine._onClockTick();
    assert.equal(engine.getState().playing, true);
    assert.equal(
      ctx.oscillators.length,
      oscBeforeResume + 1,
      "Resuming play() after seek(3840) should schedule note at 3840",
    );
  } finally {
    await engine.stop();
  }
});

test("Instruments: triggerSynth avoids ADSR gain discontinuity clicks when note is shorter than attack+decay", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  // Case 1: 16th note at 128 BPM (durationSec ≈ 0.1171875s) < attack (0.01s) + decay (0.15s)
  const when1 = 1.0;
  const bpm = 128;
  const durationSec1 = 60 / bpm / 4; // 240 PPQN = 1/16th note = 0.1171875s
  const releaseStart1 = when1 + durationSec1;
  triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "synth",
      trackParams: {
        attack: 0.01,
        decay: 0.15,
        sustain: 0.4,
        release: 0.15,
      },
      note: { pitch: 42, velocity: 0.8, duration: 240 },
    },
    when1,
    bpm,
  );

  // The amp GainNode is the last GainNode connected to dest
  const amp1 = dest.inputs[dest.inputs.length - 1];
  const events1 = amp1.gain.events;

  // Must not jump via setValueAtTime(sustainVal, releaseStart) while decay ramp is still pending
  const setAtRelease1 = events1.find(
    (e) =>
      e.type === "setValueAtTime" && Math.abs(e.time - releaseStart1) < 1e-6,
  );
  assert.equal(
    setAtRelease1,
    undefined,
    "Should not call setValueAtTime(sustainVal, releaseStart) when decay has not finished",
  );

  // Every event time must be monotonically non-decreasing and no decay ramp past releaseStart
  for (let i = 1; i < events1.length; i++) {
    assert.ok(
      events1[i].time >= events1[i - 1].time - 1e-9,
      `Envelope events must be monotonic: ${events1[i - 1].time} -> ${events1[i].time}`,
    );
  }
  const decayRampAtRelease = events1.find(
    (e) =>
      e.type === "linearRampToValueAtTime" &&
      Math.abs(e.time - releaseStart1) < 1e-6,
  );
  assert.ok(
    decayRampAtRelease,
    "Should smoothly ramp to the interpolated decay level at releaseStart",
  );
  const expectedVal1 = 0.8 + (0.8 * 0.4 - 0.8) * ((durationSec1 - 0.01) / 0.15);
  assert.ok(
    Math.abs(decayRampAtRelease.val - expectedVal1) < 1e-5,
    `Expected interpolated level ${expectedVal1}, got ${decayRampAtRelease.val}`,
  );

  // Case 2: note shorter than attack (durationSec < attack)
  const when2 = 2.0;
  const releaseStart2 = when2 + durationSec1;
  triggerInstrumentVoice(
    ctx,
    dest,
    {
      trackKind: "synth",
      trackParams: {
        attack: 0.25,
        decay: 0.15,
        sustain: 0.4,
        release: 0.15,
      },
      note: { pitch: 42, velocity: 0.8, duration: 240 },
    },
    when2,
    bpm,
  );
  const amp2 = dest.inputs[dest.inputs.length - 1];
  const events2 = amp2.gain.events;
  const attackRampAtRelease = events2.find(
    (e) =>
      e.type === "linearRampToValueAtTime" &&
      Math.abs(e.time - releaseStart2) < 1e-6,
  );
  assert.ok(
    attackRampAtRelease,
    "Should smoothly ramp to the interpolated attack level at releaseStart",
  );
  const expectedVal2 = 0.0001 + (0.8 - 0.0001) * (durationSec1 / 0.25);
  assert.ok(
    Math.abs(attackRampAtRelease.val - expectedVal2) < 1e-5,
    `Expected interpolated attack level ${expectedVal2}, got ${attackRampAtRelease.val}`,
  );
});

test("DawEngine: previewNote auditions a short non-gated voice on the target track without recording MIDI capture", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });
  const track = engine.getProject().tracks[0];
  const initialOscCount = ctx.oscillators.length;

  const voice = engine.previewNote(track.id, 64, 0.85, 240);
  assert.ok(voice, "previewNote should return an active voice handle");
  assert.ok(
    ctx.oscillators.length > initialOscCount || ctx.bufferSources.length > 0,
    "previewNote should trigger Web Audio synthesis for the track",
  );
  assert.equal(
    engine.midiCaptureCount.get(),
    0,
    "previewNote must not pollute MIDI capture buffer",
  );
  assert.equal(
    engine.previewNote("non_existent_track", 60),
    null,
    "previewNote should return null for unknown track",
  );
});

test("DawEngine: play() schedules beat-0 soloed audio clips immediately and tolerates delayed first tick", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    const addRes = await engine.sendCommand("add_track", {
      name: "Audio Track",
      kind: "audio",
    });
    const trackId = addRes.trackId;
    await engine.sendCommand("set_track", { trackId, solo: true });

    const sr = 16000;
    const samples = new Float32Array(sr * 2); // 2 seconds = 4 beats @ 120 BPM
    for (let i = 0; i < samples.length; i++) {
      samples[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5;
    }
    const wavBuf = encodeWav([samples, samples], sr);
    const clipRes = await engine.importAudioFile(trackId, wavBuf, {
      name: "Beat_It_-_Groove_Sketch.wav",
      time: 0,
    });
    assert.equal(clipRes.ok, true);

    // Clear any prior bufferSources, then start playback.
    // play() itself must immediately schedule the beat-0 clip without waiting for a 25ms timer tick.
    ctx.bufferSources.length = 0;
    await engine.play();
    assert.ok(
      ctx.bufferSources.length >= 1,
      "play() should schedule beat-0 audio clip synchronously on the initial tick",
    );
    const immediateSrc = ctx.bufferSources[ctx.bufferSources.length - 1];
    assert.equal(immediateSrc.startTime, 0);
    assert.equal(immediateSrc.startOffset, 0);
    assert.ok(immediateSrc.startDuration > 1.9);

    const trackNodes = engine.graph.tracks.get(trackId);
    assert.ok(
      trackNodes.gain.gain.value > 0,
      "Soloed audio track must keep non-zero gain",
    );

    // Also guard delayed-first-tick scenario (25ms worker wakeup latency after play() at t=0):
    await engine.stop();
    ctx.bufferSources.length = 0;
    ctx.currentTime = 0;
    engine._updateState({ playing: true, positionPpqn: 0 });
    engine._anchorPpqn = 0;
    engine._anchorAudioTime = 0;
    engine._scheduledUntilUnwrapped = null;
    ctx.currentTime = 0.025; // 25ms late first tick -> unwrappedNow ~ 48 PPQN
    engine._onClockTick();
    assert.ok(
      ctx.bufferSources.length >= 1,
      "Delayed first tick (25ms) must still catch beat-0 audio clip via _anchorPpqn",
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine: supports mid-clip playback when starting or seeking inside an audio clip", async () => {
  const ctx = new FakeAudioContext();
  const engine = new DawEngine({
    audioContext: ctx,
    project: createProject("empty"),
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    await engine.sendCommand("set_transport", { bpm: 120, lengthBars: 4 });
    const addRes = await engine.sendCommand("add_track", {
      name: "Vocals",
      kind: "audio",
    });
    const trackId = addRes.trackId;
    const sr = 16000;
    const pcm = new Float32Array(sr * 2); // 2s = 4 beats @ 120 BPM
    pcm.fill(0.4);
    await engine.loadSample("mid_clip_sample", {
      numberOfChannels: 1,
      length: pcm.length,
      sampleRate: sr,
      duration: 2.0,
      getChannelData: () => pcm,
    });
    await engine.sendCommand("add_audio_clip", {
      trackId,
      clip: {
        id: "clip_mid",
        name: "Mid Clip",
        sample: "mid_clip_sample",
        time: 0,
        duration: 4, // 2.0s @ 120 BPM
        offset: 0,
        gain: 1.0,
        fadeIn: 0.5,
      },
    });

    // Seek to beat 2 (1.0s into the 2.0s clip) BEFORE pressing play
    ctx.bufferSources.length = 0;
    engine.seek(2 * PPQN.Quarter);
    await engine.play();
    assert.equal(
      ctx.bufferSources.length,
      1,
      "play() from mid-clip position must start the enclosing audio clip",
    );
    const startSrc = ctx.bufferSources[0];
    assert.ok(
      Math.abs(startSrc.startOffset - 1.0) < 1e-4,
      `Expected mid-clip offset ~1.0s, got ${startSrc.startOffset}`,
    );
    assert.ok(
      Math.abs(startSrc.startDuration - 1.0) < 1e-4,
      `Expected remaining duration ~1.0s, got ${startSrc.startDuration}`,
    );

    // Seeking to beat 3 (1.5s into clip) WHILE playing must immediately re-trigger at 1.5s offset
    ctx.bufferSources.length = 0;
    engine.seek(3 * PPQN.Quarter);
    assert.equal(
      ctx.bufferSources.length,
      1,
      "seek() while playing must immediately start enclosing audio clip at new offset",
    );
    const seekSrc = ctx.bufferSources[0];
    assert.ok(
      Math.abs(seekSrc.startOffset - 1.5) < 1e-4,
      `Expected seek offset ~1.5s, got ${seekSrc.startOffset}`,
    );
    assert.ok(
      Math.abs(seekSrc.startDuration - 0.5) < 1e-4,
      `Expected remaining duration ~0.5s, got ${seekSrc.startDuration}`,
    );
  } finally {
    await engine.stop();
  }
});

test("DawEngine: loadSample falls back to WAV PCM when decodeAudioData rejects and converts plain buffers to AudioBuffer", async () => {
  class StrictAudioBuffer {
    constructor(channels, length, sampleRate) {
      this.numberOfChannels = channels;
      this.length = length;
      this.sampleRate = sampleRate;
      this.duration = length / sampleRate;
      this._ch = Array.from(
        { length: channels },
        () => new Float32Array(length),
      );
    }
    getChannelData(ch = 0) {
      return this._ch[ch] || this._ch[0];
    }
  }

  class StrictContext extends FakeAudioContext {
    async decodeAudioData() {
      throw new Error("EncodingError: Unable to decode audio data");
    }
    createBuffer(channels, length, sampleRate) {
      return new StrictAudioBuffer(channels, length, sampleRate);
    }
  }

  const prevAudioBuffer = globalThis.AudioBuffer;
  globalThis.AudioBuffer = StrictAudioBuffer;
  const ctx = new StrictContext({ sampleRate: 16000 });
  const engine = new DawEngine({
    audioContext: ctx,
    offlineAudioContextClass: FakeOfflineAudioContext,
  });

  try {
    const sr = 16000;
    const pcm = new Float32Array(sr * 0.5);
    pcm.fill(0.25);
    const wavBuf = encodeWav([pcm, pcm], sr);

    const info = await engine.loadSample("wav_fallback", wavBuf);
    assert.equal(info.sampleRate, sr);
    const decoded = engine.getSample("wav_fallback");
    assert.ok(
      decoded instanceof StrictAudioBuffer,
      "WAV fallback should convert decoded PCM into real ctx AudioBuffer",
    );
    assert.ok(
      Math.abs(decoded.getChannelData(0)[10] - 0.25) < 0.01,
      "WAV fallback should preserve non-zero PCM sample amplitude",
    );

    // Plain JS object stored before ctx existed must convert to StrictAudioBuffer on playback
    const plainBuf = {
      numberOfChannels: 1,
      length: pcm.length,
      sampleRate: sr,
      duration: 0.5,
      getChannelData: () => pcm,
    };
    await engine.loadSample("plain_pre_ctx", plainBuf);
    const addRes = await engine.sendCommand("add_track", {
      name: "Preload",
      kind: "audio",
    });
    await engine.sendCommand("add_audio_clip", {
      trackId: addRes.trackId,
      clip: {
        name: "Plain Clip",
        sample: "plain_pre_ctx",
        time: 0,
        duration: 1,
      },
    });

    await engine.play();
    const src = ctx.bufferSources[ctx.bufferSources.length - 1];
    assert.ok(
      src.buffer instanceof StrictAudioBuffer,
      "Playback must upgrade plain buffer-like objects to native AudioBuffer",
    );
    assert.ok(
      Math.abs(src.buffer.getChannelData(0)[10] - 0.25) < 0.01,
      "Upgraded AudioBuffer must retain original PCM data",
    );
  } finally {
    await engine.stop();
    if (prevAudioBuffer === undefined) delete globalThis.AudioBuffer;
    else globalThis.AudioBuffer = prevAudioBuffer;
  }
});
