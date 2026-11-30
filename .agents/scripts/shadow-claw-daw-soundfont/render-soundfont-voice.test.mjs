import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { createSoundfontVoiceHandle } from "./create-soundfont-voice-handle.js";
import { findPresetIndex } from "./find-preset-index.js";
import { findRegionForNote } from "./find-region-for-note.js";
import { getOrCreateAudioBuffer } from "./get-or-create-audio-buffer.js";
import { renderSoundfontVoice } from "./render-soundfont-voice.js";
import { resolveGmProgram } from "./resolve-gm-program.js";
import { Smooth } from "./smooth.js";
import { SoundfontVoice } from "./soundfont-voice.js";

describe("renderSoundfontVoice & SoundfontVoice", () => {
  it("covers renderSoundfontVoice, SoundfontVoice, Smooth, findPresetIndex, findRegionForNote, resolveGmProgram, getOrCreateAudioBuffer, createSoundfontVoiceHandle", () => {
    const sample = {
      pcm: makeSine(512, 440, 22050, 0.5),
      sampleRate: 22050,
      loopStart: 64,
      loopEnd: 256,
    };
    const region = {
      sampleIndex: 0,
      rootKey: 69,
      loopMode: 1,
      attack: 0.005,
      decay: 0.02,
      sustain: 0.5,
      release: 0.02,
      pan: 0.2,
    };

    // renderSoundfontVoice (looping)
    const rendered = renderSoundfontVoice(region, sample, 69, 0.8, 0.03, 22050);
    assert.ok(rendered.left.length > 0);
    assert.ok(rendered.right.length > 0);

    // renderSoundfontVoice early finish
    const shortSample = {
      pcm: makeSine(64, 440, 22050, 0.5),
      sampleRate: 22050,
      loopStart: 0,
      loopEnd: 0,
    };
    const shortRegion = {
      sampleIndex: 0,
      rootKey: 69,
      loopMode: 0,
      attack: 0.001,
      decay: 0.005,
      sustain: 0.5,
      release: 0.005,
      pan: 0,
      keyMin: 0,
      keyMax: 127,
      velMin: 0,
      velMax: 127,
    };
    renderSoundfontVoice(shortRegion, shortSample, 69, 0.8, 0.1, 22050);

    // SoundfontVoice non-looping, empty pcm, isActive, forceStop, Smooth.value()
    const voice = new SoundfontVoice();
    assert.equal(voice.isActive(), false);
    voice.start(1, 69, 0, 0.8, { ...region, loopMode: 0 }, sample, 22050);
    assert.equal(voice.isActive(), true);
    assert.equal(
      voice.process(
        new Float32Array(16),
        new Float32Array(16),
        new Float32Array(0),
      ),
      true,
    );
    const outL = new Float32Array(1024);
    const outR = new Float32Array(1024);
    assert.equal(voice.process(outL, outR, sample.pcm), true);
    voice.forceStop();
    assert.equal(voice.isActive(), false);

    const sm = new Smooth(0.005, 22050);
    sm.process(1.0);
    assert.ok(sm.value() > 0);

    // findPresetIndex branches
    assert.equal(findPresetIndex(null, 0, 0), 0);
    const fakeSf = {
      presets: [[], [], []],
      programMap: { "0:5": 1, "128:0": 2 },
      presetsMeta: [
        { bank: 0, program: 0 },
        { bank: 0, program: 5 },
        { bank: 128, program: 0 },
      ],
    };
    assert.equal(findPresetIndex(fakeSf, 5, 0), 1);
    assert.equal(findPresetIndex(fakeSf, 5, 1), 1); // fallback to bank 0
    assert.equal(findPresetIndex(fakeSf, 99, 128), 2); // fallback to same bank
    assert.equal(findPresetIndex(fakeSf, 99, 9), 2); // clamped fallback

    // findRegionForNote fallback
    assert.equal(findRegionForNote({ presets: [] }, 0, 60, 100), null);
    assert.equal(
      findRegionForNote(
        { presets: [[{ keyMin: 70, keyMax: 80, velMin: 0, velMax: 127 }]] },
        0,
        60,
        100,
      ).keyMin,
      70,
    );

    // resolveGmProgram
    assert.equal(resolveGmProgram(42), 42);
    assert.equal(resolveGmProgram(null), 0);
    assert.equal(resolveGmProgram("25"), 25);
    assert.equal(resolveGmProgram("not-a-gm-name"), 0);

    // getOrCreateAudioBuffer: null, copyToChannel, throwing copyToChannel
    const ctx = new FakeAudioContext();
    assert.equal(getOrCreateAudioBuffer(null, sample), null);
    const ctxCopy = new FakeAudioContext();
    const origCB = ctxCopy.createBuffer.bind(ctxCopy);
    ctxCopy.createBuffer = (c, l, sr) => {
      const b = origCB(c, l, sr);
      b.copyToChannel = () => {};
      return b;
    };
    const ab1 = getOrCreateAudioBuffer(ctxCopy, sample);
    const ab2 = getOrCreateAudioBuffer(ctxCopy, sample);
    assert.equal(ab1, ab2);

    // createSoundfontVoiceHandle disconnect + onended
    const h = createSoundfontVoiceHandle(
      [
        {
          disconnect() {
            throw new Error("ignore");
          },
        },
      ],
      [
        {
          stop() {
            throw new Error("ignore");
          },
        },
      ],
      0.05,
      ctx,
    );
    let ended = false;
    h.onended = () => {
      ended = true;
    };
    h.disconnect();
    assert.equal(ended, true);
  });
});
