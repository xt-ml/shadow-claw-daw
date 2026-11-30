import test from "node:test";
import assert from "node:assert/strict";
import { INSTRUMENT_PRESETS } from "./instrument-presets.js";
import { GENRE_TEMPLATES } from "./genre-templates.js";
import { generateGenrePattern } from "./generate-genre-pattern.js";
import { INSTRUMENT_SCHEMAS } from "../shadow-claw-daw-schema/instrument-schemas.js";
import { getDefaultParams } from "../shadow-claw-daw-schema/get-default-params.js";
import { computeEventsInRange } from "../shadow-claw-daw/compute-events-in-range.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { applyCommand } from "../shadow-claw-daw/apply-command.js";

test("shadow-claw-daw-presets: provides rich synth presets and genre templates without duplicating techno-bass", () => {
  assert.equal(INSTRUMENT_PRESETS["techno-bass"], undefined);
  assert.ok(GENRE_TEMPLATES["techno-bass"]);
  assert.equal(GENRE_TEMPLATES["techno-bass"].bpm, 132);

  assert.ok(INSTRUMENT_PRESETS["pop-pluck"]);
  assert.ok(INSTRUMENT_PRESETS["warm-pad"]);
  assert.ok(INSTRUMENT_PRESETS["acid-303"]);

  const technoProject = generateGenrePattern("techno-bass");
  assert.equal(technoProject.bpm, 132);
  assert.ok(technoProject.tracks.some((t) => t.kind === "drums"));
  const technoBass = technoProject.tracks.find((t) => t.id === "trk_bass");
  assert.ok(technoBass);
  assert.equal(technoBass.kind, "synth");
  assert.equal(technoBass.params.waveform, "sawtooth");
  assert.ok(technoBass.params.filterEnvAmount > 0);

  const popProject = generateGenrePattern("pop");
  assert.equal(popProject.bpm, 118);
  assert.ok(popProject.tracks.length >= 2);

  const trapProject = generateGenrePattern("trap");
  assert.equal(trapProject.bpm, 140);
  const trapBass = trapProject.tracks.find((t) => t.id === "trk_bass");
  assert.equal(trapBass.instrument, "808");
  assert.ok(trapBass.notes.length > 0);

  const acidProject = generateGenrePattern("acid");
  assert.equal(acidProject.bpm, 135);
  const acidBass = acidProject.tracks.find((t) => t.id === "trk_bass");
  assert.equal(acidBass.instrument, "cubed");
  assert.ok(acidBass.notes.some((n) => n.accent));

  const ambientProject = generateGenrePattern("ambient");
  assert.equal(ambientProject.bpm, 75);
  const ambientPad = ambientProject.tracks.find((t) => t.id === "trk_bass");
  assert.equal(ambientPad.instrument, "noise-pad");
});

test("computeEventsInRange with MIDI FX: arpeggio expands note into 16ths", () => {
  const project = {
    version: 1,
    bpm: 120,
    signature: [4, 4],
    lengthBars: 1,
    tracks: [
      {
        id: "trk_arp",
        name: "Arp",
        kind: "synth",
        volume: 0.8,
        pan: 0,
        mute: false,
        solo: false,
        midiFx: [{ type: "arpeggio", mode: "up", rateSteps: 1, octaves: 2 }],
        notes: [
          // Held C minor chord across bar
          { position: 0, duration: 3840, pitch: 48, velocity: 0.8 },
          { position: 0, duration: 3840, pitch: 51, velocity: 0.8 },
          { position: 0, duration: 3840, pitch: 55, velocity: 0.8 },
        ],
      },
    ],
  };

  const events = computeEventsInRange(project, 0, 3840);
  assert.ok(
    events.length > 3,
    "arpeggiator should generate repeated 16th-note events across the bar",
  );
});

test("applyCommand('manage_fx'): adds, updates, resets, and removes audio/midi fx on track", () => {
  let p = createProject("basic-beat");
  const trackId = "trk_bass";

  // 1. Add FX
  const addRes = applyCommand(p, "manage_fx", {
    trackId,
    action: "add",
    fxType: "fold",
    params: { driveDb: 12, mix: 0.8 },
  });
  p = addRes.project;
  const bass = p.tracks.find((t) => t.id === trackId);
  assert.equal(bass.fx.length, 1);
  assert.equal(bass.fx[0].type, "fold");
  assert.equal(bass.fx[0].driveDb, 12);

  // 2. Update FX
  const updateRes = applyCommand(p, "manage_fx", {
    trackId,
    action: "update",
    fxType: "fold",
    params: { driveDb: 18 },
  });
  p = updateRes.project;
  assert.equal(p.tracks.find((t) => t.id === trackId).fx[0].driveDb, 18);

  // 3. Reset FX
  const resetRes = applyCommand(p, "manage_fx", {
    trackId,
    action: "reset",
    fxType: "fold",
  });
  p = resetRes.project;
  assert.equal(p.tracks.find((t) => t.id === trackId).fx[0].driveDb, 0);

  // 4. Remove FX
  const removeRes = applyCommand(p, "manage_fx", {
    trackId,
    action: "remove",
    fxType: "fold",
  });
  p = removeRes.project;
  assert.equal(p.tracks.find((t) => t.id === trackId).fx.length, 0);
});

test("applyCommand('manage_fx'): remove with fxId only removes the targeted FX instance when duplicates exist", () => {
  let p = createProject("basic-beat");
  const trackId = "trk_bass";

  p = applyCommand(p, "manage_fx", {
    trackId,
    action: "add",
    fxType: "fold",
    fxId: "fx_fold_1",
    params: { driveDb: 6 },
  }).project;
  p = applyCommand(p, "manage_fx", {
    trackId,
    action: "add",
    fxType: "fold",
    fxId: "fx_fold_2",
    params: { driveDb: 12 },
  }).project;

  assert.equal(p.tracks.find((t) => t.id === trackId).fx.length, 2);

  p = applyCommand(p, "manage_fx", {
    trackId,
    action: "remove",
    fxType: "fold",
    fxId: "fx_fold_2",
  }).project;

  const remaining = p.tracks.find((t) => t.id === trackId).fx;
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, "fx_fold_1");
});

test("INSTRUMENT_SCHEMAS: defines parameters and defaults for all 9 roster instruments", () => {
  const expected = [
    "vaporisateur",
    "playfield",
    "808",
    "cubed",
    "pluck",
    "tubular",
    "neon",
    "noise-pad",
    "korpus",
    "nano",
    "soundfont",
  ];
  for (const name of expected) {
    assert.ok(INSTRUMENT_SCHEMAS[name], `Missing schema for ${name}`);
  }

  assert.equal(INSTRUMENT_SCHEMAS["808"].preset.default, "clean");
  assert.equal(INSTRUMENT_SCHEMAS.cubed.waveform.default, "sawtooth");
  assert.equal(INSTRUMENT_SCHEMAS.pluck.preset.default, "guitarish");
  assert.equal(INSTRUMENT_SCHEMAS.tubular.algorithm.default, 1);
  assert.equal(INSTRUMENT_SCHEMAS.neon.mode.default, "normal");
  assert.equal(INSTRUMENT_SCHEMAS["noise-pad"].preset.default, "air_pad");
  assert.equal(INSTRUMENT_SCHEMAS.korpus.exciter.default, "strike");
  assert.equal(INSTRUMENT_SCHEMAS.nano.rootKey.default, 60);
  assert.equal(INSTRUMENT_SCHEMAS.soundfont.program.default, 0);
});

test("applyCommand('set_instrument'): updates track instrument and persists custom parameters", () => {
  let p = createProject("acid-groove");
  const trackId = "trk_bass";

  const res = applyCommand(p, "set_instrument", {
    trackId,
    instrument: "cubed",
    params: { cutoff: 550, resonance: 18.0, waveform: "square" },
  });

  const updatedTrack = res.project.tracks.find((t) => t.id === trackId);
  assert.equal(updatedTrack.instrument, "cubed");
  assert.equal(updatedTrack.params.cutoff, 550);
  assert.equal(updatedTrack.params.resonance, 18.0);
  assert.equal(updatedTrack.params.waveform, "square");
});

test("shadow-claw-daw-schema: defines complete schemas and defaults for new Audio FX", () => {
  const fxTypes = [
    "autotune",
    "vocoder",
    "maximizer",
    "tidal",
    "transient",
    "sidechain",
    "zeitgeist",
    "notefilter",
    "chord",
    "humanize",
  ];
  for (const fxType of fxTypes) {
    const defaults = getDefaultParams(fxType);
    assert.ok(defaults, `Defaults missing for ${fxType}`);
    assert.ok(Object.keys(defaults).length > 0, `No defaults for ${fxType}`);
  }
  assert.equal(getDefaultParams("autotune").scale, "chromatic");
  assert.equal(getDefaultParams("maximizer").lookahead, true);
  assert.equal(getDefaultParams("zeitgeist").template, "swing16");
});

test("set_step_lock & computeEventsInRange: merges per-step parameter locks onto scheduled events", () => {
  let p = createProject("basic-beat");
  const trackId = "trk_bass";
  // basic-beat has bass note at position 480 -> step 2
  const lockRes = applyCommand(p, "set_step_lock", {
    trackId,
    step: 2,
    param: "cutoff",
    value: 3400,
  });
  p = lockRes.project;
  assert.equal(lockRes.result.updated, 1);
  assert.equal(lockRes.result.locks.cutoff, 3400);

  const events = computeEventsInRange(p, 0, 3840);
  const lockedEv = events.find(
    (e) => e.trackId === trackId && e.position === 480,
  );
  const unlockedEv = events.find(
    (e) => e.trackId === trackId && e.position === 1440,
  );
  assert.equal(lockedEv.trackParams.cutoff, 3400);
  assert.equal(unlockedEv.trackParams.cutoff, 800);
});
