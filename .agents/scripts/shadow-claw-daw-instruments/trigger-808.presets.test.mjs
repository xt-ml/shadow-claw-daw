import test from "node:test";
import assert from "node:assert/strict";
import { triggerSynth } from "./trigger-synth.js";
import { triggerDrums } from "./trigger-drums.js";
import { trigger808 } from "./trigger-808.js";
import { triggerCubed } from "./trigger-cubed.js";
import { triggerPluck } from "./trigger-pluck.js";
import { triggerTubular } from "./trigger-tubular.js";
import { triggerNeon } from "./trigger-neon.js";
import { triggerNoisePad } from "./trigger-noise-pad.js";
import { triggerKorpus } from "./trigger-korpus.js";
import { triggerNano } from "./trigger-nano.js";
import { triggerPsg } from "./trigger-psg.js";
import { triggerSoundfont } from "./trigger-soundfont.js";
import { triggerInstrumentVoice } from "./trigger-instrument-voice.js";
import { setCachedSoundfont } from "./set-cached-soundfont.js";
import { getCachedSoundfont } from "./get-cached-soundfont.js";
import { clearSoundfontCache } from "./clear-soundfont-cache.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("Vaporisateur: triggers multi-oscillator synth voice with filter envelope sweep", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  const voice = triggerSynth(
    ctx,
    dest,
    { pitch: 36, velocity: 0.9, duration: 480 },
    0.1,
    {
      waveform: "sawtooth",
      osc2Waveform: "square",
      osc2Octave: -1,
      osc2Detune: 10,
      osc2Mix: 0.4,
      subMix: 0.3,
      cutoff: 400,
      resonance: 5,
      filterEnvAmount: 2500,
      filterDecay: 0.12,
      attack: 0.01,
      decay: 0.2,
      sustain: 0.4,
      release: 0.1,
    },
    128,
  );

  assert.ok(voice);
});

test("Playfield drums: synthesizes 12 GM drum voices without errors", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  // Test 12 percussion pitches: kick (36), rim (37), snare (38), clap (39),
  // closed hat (42), low tom (41), open hat (46), mid tom (45), high tom (48),
  // crash (49), ride (51), shaker/cowbell (54/56)
  const pitches = [36, 37, 38, 39, 41, 42, 45, 46, 48, 49, 51, 54];
  for (const pitch of pitches) {
    const voice = triggerDrums(
      ctx,
      dest,
      { pitch, velocity: 0.8 },
      0.1,
      1.0,
      0,
    );
    assert.ok(voice, `drum pitch ${pitch} should trigger voice`);
  }
});

test("9-Instrument Roster: triggers all procedural instruments and returns valid voice handles", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();
  const note = { pitch: 48, velocity: 0.85, duration: 480 };

  // 1. 808 Sub Bass
  const v808 = trigger808(
    ctx,
    dest,
    note,
    0,
    { preset: "dist", glide: 0.04 },
    120,
    1,
  );
  assert.ok(typeof v808.stop === "function");
  v808.stop(0.1);

  // 2. Cubed TB-303
  const vCubed = triggerCubed(
    ctx,
    dest,
    { ...note, accent: true },
    0,
    { cutoff: 500, resonance: 14 },
    120,
    1,
  );
  assert.ok(typeof vCubed.stop === "function");
  vCubed.stop(0.1);

  // 3. Pluck Karplus-Strong
  const vPluck = triggerPluck(
    ctx,
    dest,
    note,
    0,
    { tone: 0.8, decay: 0.5 },
    120,
    1,
  );
  assert.ok(typeof vPluck.stop === "function");
  vPluck.stop(0.1);

  // 4. Tubular DX7 6-Op FM
  const vTubular = triggerTubular(
    ctx,
    dest,
    note,
    0,
    { algorithm: 5, modIndex: 3.0 },
    120,
    1,
  );
  assert.ok(typeof vTubular.stop === "function");
  vTubular.stop(0.1);

  // 5. Neon Casio CZ-101
  const vNeon = triggerNeon(
    ctx,
    dest,
    note,
    0,
    { mode: "ring", dcw: 0.7 },
    120,
    1,
  );
  assert.ok(typeof vNeon.stop === "function");
  vNeon.stop(0.1);

  // 6. Noise Pad
  const vNoisePad = triggerNoisePad(
    ctx,
    dest,
    note,
    0,
    { texture: 0.3, attack: 0.2 },
    120,
    1,
  );
  assert.ok(typeof vNoisePad.stop === "function");
  vNoisePad.stop(0.1);

  // 7. Korpus Physical Modeling
  const vKorpus = triggerKorpus(
    ctx,
    dest,
    note,
    0,
    { exciter: "strike", materialA: "bell" },
    120,
    1,
  );
  assert.ok(typeof vKorpus.stop === "function");
  vKorpus.stop(0.1);

  // 8. Nano Micro-Sampler
  const vNano = triggerNano(ctx, dest, note, 0, { rootKey: 48 }, 120, 1);
  assert.ok(typeof vNano.stop === "function");
  vNano.stop(0.1);

  // 9. SoundFont General MIDI
  const vSoundfont = triggerSoundfont(
    ctx,
    dest,
    note,
    0,
    { program: 40 },
    120,
    1,
  );
  assert.ok(typeof vSoundfont.stop === "function");
  vSoundfont.stop(0.1);
});

test("triggerInstrumentVoice: dispatches seamlessly based on trackInstrument attribute", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();
  const note = { pitch: 36, velocity: 0.9, duration: 240 };

  const instruments = [
    "808",
    "cubed",
    "pluck",
    "tubular",
    "neon",
    "noise-pad",
    "korpus",
    "nano",
    "soundfont",
    "drums",
    "vaporisateur",
  ];

  for (const inst of instruments) {
    const voice = triggerInstrumentVoice(
      ctx,
      dest,
      {
        trackInstrument: inst,
        trackParams: {},
        trackVolume: 0.9,
        note,
      },
      0,
      120,
    );
    assert.ok(voice, `Failed to get voice handle for ${inst}`);
    assert.ok(typeof voice.stop === "function");
  }
});

test("SoundFont Caching & Bundling: stores, retrieves, and clears binary soundfont banks", () => {
  clearSoundfontCache();
  assert.equal(getCachedSoundfont("A320U_drums.sf2"), undefined);

  const mockSf2 = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x73, 0x66, 0x62, 0x6b,
  ]);
  setCachedSoundfont("A320U_drums.sf2", mockSf2.buffer);

  const retrieved = getCachedSoundfont("A320U_drums.sf2");
  assert.ok(retrieved instanceof ArrayBuffer);
  assert.equal(retrieved.byteLength, 12);

  clearSoundfontCache();
  assert.equal(getCachedSoundfont("A320U_drums.sf2"), undefined);
});

test("Tubular 6-Op FM & PSG Chiptune: trigger multi-operator FM graphs, feedback PeriodicWave, and YM2149 PSG modes", () => {
  const ctx = new FakeAudioContext();
  const dest = ctx.createGain();

  const fmVoice = triggerTubular(
    ctx,
    dest,
    { pitch: 60, velocity: 0.9, duration: 480 },
    0,
    {
      algorithm: 1,
      feedback: 5,
      modIndex: 3.0,
      op1Ratio: 1,
      op1Level: 1,
      op2Ratio: 2,
      op2Level: 0.8,
      op3Ratio: 1,
      op3Level: 0.7,
      op4Ratio: 3,
      op4Level: 0.6,
      op5Ratio: 1,
      op5Level: 0.5,
      op6Ratio: 4,
      op6Level: 0.4,
    },
    120,
    1,
    { gate: true },
  );
  assert.ok(
    ctx.oscillators.length >= 6,
    "All 6 FM operators should instantiate",
  );
  assert.ok(
    ctx.oscillators.some((o) => o.periodicWave),
    "Feedback operator must bind cached Bessel PeriodicWave",
  );
  fmVoice.setPitchBend(2);
  fmVoice.updateParams({ modIndex: 4.5 });
  fmVoice.release(0.2);

  for (const mode of ["ym", "ay", "noise", "mix"]) {
    const psgVoice = triggerPsg(
      ctx,
      dest,
      { pitch: 64, velocity: 0.85, duration: 240 },
      0,
      { mode, duty: 0.25, noisePeriod: 12, arpSteps: 7 },
      120,
      1,
    );
    assert.ok(typeof psgVoice.stop === "function");
    psgVoice.stop(0.2);
  }
});
