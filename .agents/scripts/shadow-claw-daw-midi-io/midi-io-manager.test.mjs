import test from "node:test";
import assert from "node:assert/strict";
import { FakeMIDIAccess } from "../../../test/helpers/fake-midi-access.mjs";
import { FakeMIDIPort } from "../../../test/helpers/fake-midi-access.mjs";
import { MidiIoManager } from "./midi-io-manager.js";

test("midi-io: MidiIoManager covers init states, hot-plug, dedup, port toggles, MIDI learn, all CC modes, soft takeover, and outputs", async () => {
  // Unsupported
  const unsupportedMgr = new MidiIoManager(null, { navigatorObj: null });
  assert.equal(await unsupportedMgr.init(), "unsupported");
  assert.equal(unsupportedMgr.sendNoteOn("trk_1", 60), false);

  // Denied
  const deniedMgr = new MidiIoManager(null, {
    navigatorObj: {
      requestMIDIAccess: async () => {
        throw new Error("denied");
      },
    },
  });
  assert.equal(await deniedMgr.init(), "denied");

  // Ready with fake engine and FakeMIDIAccess
  const calls = [];
  const projectState = {
    bpm: 120,
    swing: 0,
    metronome: { enabled: false },
    master: { volume: 0.8 },
    tracks: [
      {
        id: "trk_1",
        name: "Lead",
        kind: "synth",
        volume: 0.8,
        pan: 0,
        mute: false,
        solo: false,
        recordArm: true,
        params: { cutoff: 1000, flag: false },
        midiOutput: { enabled: true, deviceId: "out1", channel: 2 },
      },
      {
        id: "trk_2",
        name: "Disabled",
        kind: "synth",
        midiInput: { enabled: false },
      },
    ],
    midiMappings: [],
  };
  let isPlaying = false;
  let isRecording = false;
  const fakeEngine = {
    project: { get: () => projectState },
    selectedTrackId: { get: () => "trk_1" },
    getState: () => ({ playing: isPlaying, recording: isRecording }),
    play: () => {
      isPlaying = true;
      calls.push("play");
    },
    pause: () => {
      isPlaying = false;
      calls.push("pause");
    },
    stop: () => {
      isPlaying = false;
      calls.push("stop");
    },
    panic: () => calls.push("panic"),
    startRecording: () => {
      isRecording = true;
      calls.push("startRecording");
    },
    stopRecording: () => {
      isRecording = false;
      calls.push("stopRecording");
    },
    liveNoteOn: (t, p, v) => calls.push(["liveNoteOn", t, p, v]),
    liveNoteOff: (t, p) => calls.push(["liveNoteOff", t, p]),
    setSustainPedal: (t, down) => calls.push(["sustain", t, down]),
    setPitchBend: (t, val) => calls.push(["pitchBend", t, val]),
    setLiveTransportParam: (patch) => {
      Object.assign(projectState, patch);
      calls.push(["liveTransport", patch]);
    },
    commitLiveTransportParam: () => calls.push("commitTransport"),
    setLiveMasterParam: (patch) => {
      Object.assign(projectState.master, patch);
      calls.push(["liveMaster", patch]);
    },
    commitLiveMasterParam: () => calls.push("commitMaster"),
    setLiveTrackParam: (t, patch) => {
      const trk = projectState.tracks.find((x) => x.id === t);
      if (patch.params) Object.assign(trk.params, patch.params);
      else Object.assign(trk, patch);
      calls.push(["liveTrack", t, patch]);
    },
    commitLiveTrackParam: (t) => calls.push(["commitTrack", t]),
    sendCommand: (name, params) => {
      calls.push(["cmd", name, params]);
      if (name === "set_metronome")
        projectState.metronome.enabled = params.enabled;
    },
  };

  const in1 = new FakeMIDIPort({
    id: "in1",
    name: "Controller A",
    type: "input",
  });
  const in2 = new FakeMIDIPort({
    id: "in2",
    name: "Controller B",
    type: "input",
  });
  const out1 = new FakeMIDIPort({
    id: "out1",
    name: "Synth Out",
    type: "output",
  });
  const access = new FakeMIDIAccess({ inputs: [in1, in2], outputs: [out1] });

  const mgr = new MidiIoManager(fakeEngine, {
    navigatorObj: { requestMIDIAccess: async () => access },
    crossPortDedupWindowMs: 80,
  });
  assert.equal(await mgr.init({ sysex: false }), "ready");
  assert.equal(mgr.state.get().inputs.length, 2);
  assert.equal(mgr.state.get().outputs.length, 1);

  // Hardware outputs
  assert.equal(mgr.sendNoteOn("trk_1", 60, 0.8), true);
  assert.equal(mgr.sendNoteOff("trk_1", 60), true);
  assert.equal(mgr.sendAllNotesOff("trk_1"), true);
  assert.equal(out1.sentMessages.length, 3);
  assert.equal(mgr.sendNoteOn("trk_2", 60), false);

  // Note on + twin-port 80ms dedup (in2 sends identical note within 80ms -> ignored)
  in1.emitMessage([0x90, 60, 100]);
  in2.emitMessage([0x90, 60, 100]);
  assert.equal(
    calls.filter((c) => Array.isArray(c) && c[0] === "liveNoteOn").length,
    1,
  );

  // Eviction when > 128 entries in _recentPortMessages
  for (let i = 0; i < 130; i++) {
    mgr._recentPortMessages.set(`k${i}`, { portId: "in1", timeMs: -1000 });
  }
  in1.emitMessage([0x80, 60, 0]); // note-off + triggers cleanup

  // Port disable releases held notes & ignores messages
  in1.emitMessage([0x90, 62, 100]);
  mgr.setInputPortEnabled("", false); // noop
  mgr.setInputPortEnabled("in1", false);
  in1.emitMessage([0x90, 64, 100]); // ignored while disabled
  assert.equal(
    calls.filter(
      (c) => Array.isArray(c) && c[0] === "liveNoteOff" && c[2] === 62,
    ).length,
    1,
  );
  mgr.setInputPortEnabled("in1", true);

  // Hot-plug disconnect releases held notes
  in1.emitMessage([0x90, 65, 100]);
  access.disconnectPort("in1");
  assert.equal(
    calls.filter(
      (c) => Array.isArray(c) && c[0] === "liveNoteOff" && c[2] === 65,
    ).length,
    1,
  );
  access.connectPort(in1);

  // Sustain (CC 64), Panic (CC 123 & CC 120), Pitch Bend
  in1.emitMessage([0xb0, 64, 127]);
  in1.emitMessage([0xb0, 123, 0]);
  in1.emitMessage([0xb0, 120, 0]);
  in1.emitMessage([0xe0, 127, 127]);
  assert.ok(
    calls.some((c) => Array.isArray(c) && c[0] === "sustain" && c[2] === true),
  );
  assert.ok(calls.includes("panic"));
  assert.ok(calls.some((c) => Array.isArray(c) && c[0] === "pitchBend"));

  // MIDI Learn start + bind + cancel
  mgr.startMidiLearn({ trackId: "trk_1", param: "volume" });
  assert.equal(mgr.state.get().learning.active, true);
  in1.emitMessage([0xb0, 21, 64]);
  assert.equal(mgr.state.get().learning.active, false);
  assert.ok(
    calls.some((c) => Array.isArray(c) && c[1] === "set_midi_learn_mapping"),
  );
  mgr.startMidiLearn({ trackId: "trk_1", param: "pan" });
  mgr.cancelMidiLearn();
  assert.equal(mgr.state.get().learning.active, false);

  // Transport, Master, Track CC mappings across all modes
  projectState.midiMappings = [
    { cc: 1, trackId: "transport", param: "play", mode: "trigger" },
    { cc: 2, trackId: "transport", param: "stop", mode: "trigger" },
    { cc: 3, trackId: "transport", param: "pause", mode: "trigger" },
    { cc: 4, trackId: "transport", param: "panic", mode: "trigger" },
    { cc: 5, trackId: "transport", param: "toggle_play", mode: "toggle" },
    { cc: 6, trackId: "transport", param: "toggle_play", mode: "momentary" },
    { cc: 7, trackId: "transport", param: "toggle_play", mode: "continuous" },
    { cc: 8, trackId: "transport", param: "record", mode: "toggle" },
    { cc: 9, trackId: "transport", param: "record", mode: "momentary" },
    { cc: 10, trackId: "transport", param: "metronome", mode: "toggle" },
    { cc: 11, trackId: "transport", param: "metronome", mode: "momentary" },
    { cc: 12, trackId: "transport", param: "metronome", mode: "continuous" },
    {
      cc: 13,
      trackId: "transport",
      param: "bpm",
      min: 60,
      max: 180,
      mode: "continuous",
    },
    { cc: 14, trackId: "transport", param: "unknown" },
    {
      cc: 15,
      trackId: "master",
      param: "volume",
      min: 0,
      max: 1,
      mode: "continuous",
    },
    { cc: 16, trackId: "selected", param: "mute", mode: "toggle" },
    { cc: 17, trackId: "selected", param: "solo", mode: "momentary" },
    { cc: 18, trackId: "selected", param: "recordArm", mode: "trigger" },
    {
      cc: 19,
      trackId: "trk_1",
      param: "cutoff",
      min: 100,
      max: 10000,
      scaling: "exponential",
      mode: "continuous",
    },
    {
      cc: 20,
      trackId: "trk_1",
      param: "volume",
      min: 0,
      max: 1,
      mode: "toggle",
    },
    {
      cc: 21,
      trackId: "trk_1",
      param: "volume",
      min: 0,
      max: 1,
      mode: "momentary",
    },
    {
      cc: 22,
      trackId: "trk_1",
      param: "volume",
      min: 0,
      max: 1,
      mode: "trigger",
    },
    // Duplicate target to exercise appliedTargets dedup
    {
      cc: 22,
      trackId: "trk_1",
      param: "volume",
      min: 0,
      max: 1,
      mode: "trigger",
    },
  ];

  for (const cc of [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    22,
  ]) {
    in1.emitMessage([0xb0, cc, 0]);
    in1.emitMessage([0xb0, cc, 127]);
    in1.emitMessage([0xb0, cc, 0]);
  }
  // Toggle play again to flip playing->pause and record->stopRecording
  in1.emitMessage([0xb0, 5, 127]);
  in1.emitMessage([0xb0, 8, 127]);

  // Soft takeover: enable, test block -> cross pickup -> engaged -> external drift disengage
  mgr.setSoftTakeover(true);
  projectState.tracks[0].volume = 0.5;
  const volMap = {
    cc: 30,
    trackId: "trk_1",
    param: "volume",
    min: 0,
    max: 1,
    mode: "continuous",
    softTakeover: true,
  };
  projectState.midiMappings.push(volMap);
  // Far below 0.5 -> blocked
  in1.emitMessage([0xb0, 30, 10]);
  assert.equal(projectState.tracks[0].volume, 0.5);
  // Cross above 0.5 -> engages pickup!
  in1.emitMessage([0xb0, 30, 90]);
  assert.ok(projectState.tracks[0].volume > 0.6);
  // While engaged, move slightly -> stays engaged
  in1.emitMessage([0xb0, 30, 95]);
  // External drift -> disengages
  projectState.tracks[0].volume = 0.1;
  in1.emitMessage([0xb0, 30, 100]);
  assert.equal(projectState.tracks[0].volume, 0.1);
  // Move within 3% threshold -> re-engages
  in1.emitMessage([0xb0, 30, 13]);
  assert.ok(Math.abs(projectState.tracks[0].volume - 13 / 127) < 0.02);

  // Wait briefly for debounced commits to fire cleanly
  await new Promise((r) => setTimeout(r, 170));
  assert.ok(calls.includes("commitTransport"));
  assert.ok(calls.includes("commitMaster"));
});

test("midi-io: soft takeover blocks transport bpm and master volume until pickup", async () => {
  const projectState = {
    bpm: 120,
    swing: 0,
    master: { volume: 0.5 },
    tracks: [],
    midiMappings: [
      {
        cc: 40,
        trackId: "transport",
        param: "bpm",
        min: 60,
        max: 180,
        mode: "continuous",
        softTakeover: true,
      },
      {
        cc: 41,
        trackId: "master",
        param: "volume",
        min: 0,
        max: 1,
        mode: "continuous",
        softTakeover: true,
      },
    ],
  };
  let transportCalls = 0;
  let masterCalls = 0;
  const fakeEngine = {
    project: { get: () => projectState },
    selectedTrackId: { get: () => null },
    setLiveTransportParam: (p) => {
      transportCalls++;
      Object.assign(projectState, p);
    },
    commitLiveTransportParam: () => {},
    setLiveMasterParam: (p) => {
      masterCalls++;
      Object.assign(projectState.master, p);
    },
    commitLiveMasterParam: () => {},
  };
  const in1 = new FakeMIDIPort({ id: "in_st", name: "ST", type: "input" });
  const access = new FakeMIDIAccess({ inputs: [in1] });
  const mgr = new MidiIoManager(fakeEngine, {
    navigatorObj: { requestMIDIAccess: async () => access },
  });
  await mgr.init();
  in1.emitMessage([0xb0, 40, 5]); // far from 120 -> blocked
  in1.emitMessage([0xb0, 41, 5]); // far from 0.5 -> blocked
  assert.equal(transportCalls, 0);
  assert.equal(masterCalls, 0);
});
