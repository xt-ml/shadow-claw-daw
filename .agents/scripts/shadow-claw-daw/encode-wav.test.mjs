import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeWav } from "./encode-wav.js";
import { decodeWavHeader } from "./decode-wav-header.js";

test("encodeWav and decodeWavHeader: supports 16-bit, 24-bit PCM and 32-bit Float", () => {
  const sampleRate = 44100;
  const numFrames = 200;
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);
  for (let i = 0; i < numFrames; i++) {
    left[i] = Math.sin((i / numFrames) * Math.PI * 2) * 0.8;
    right[i] = -left[i];
  }

  // 16-bit PCM
  const wav16 = encodeWav([left, right], sampleRate, { bitDepth: 16 });
  assert.equal(wav16.byteLength, 44 + numFrames * 4);
  const info16 = decodeWavHeader(wav16);
  assert.equal(info16.audioFormat, 1);
  assert.equal(info16.numChannels, 2);
  assert.equal(info16.sampleRate, sampleRate);
  assert.equal(info16.bitsPerSample, 16);
  assert.equal(info16.numFrames, numFrames);

  // 24-bit PCM
  const wav24 = encodeWav([left, right], sampleRate, { bitDepth: 24 });
  assert.equal(wav24.byteLength, 44 + numFrames * 6);
  const info24 = decodeWavHeader(wav24);
  assert.equal(info24.audioFormat, 1);
  assert.equal(info24.numChannels, 2);
  assert.equal(info24.sampleRate, sampleRate);
  assert.equal(info24.bitsPerSample, 24);
  assert.equal(info24.numFrames, numFrames);

  // 32-bit IEEE Float
  const wav32 = encodeWav([left, right], sampleRate, { bitDepth: 32 });
  assert.equal(wav32.byteLength, 44 + numFrames * 8);
  const info32 = decodeWavHeader(wav32);
  assert.equal(info32.audioFormat, 3);
  assert.equal(info32.numChannels, 2);
  assert.equal(info32.sampleRate, sampleRate);
  assert.equal(info32.bitsPerSample, 32);
  assert.equal(info32.numFrames, numFrames);
});
