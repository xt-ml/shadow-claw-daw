import test from "node:test";
import assert from "node:assert/strict";
import { computeWaveformEnvelope } from "./compute-waveform-envelope.js";
import { makeSine } from "../../../../test/helpers/studio-helpers.mjs";

test("computeWaveformEnvelope", () => {
  assert.deepEqual(computeWaveformEnvelope(null, 10), []);
  assert.deepEqual(computeWaveformEnvelope(new Float32Array(0), 10), []);
  assert.deepEqual(computeWaveformEnvelope(new Float32Array([0.5]), 0), []);
  const sine = makeSine(440, 8000, 0.1, 0.8);
  const envDefault = computeWaveformEnvelope(sine);
  assert.equal(envDefault.length, 200);
  const env = computeWaveformEnvelope(sine, 20);
  assert.equal(env.length, 20);
  assert.ok(env[0].rms > 0);
  const envRange = computeWaveformEnvelope(sine, 10, {
    startFrame: 100,
    endFrame: 300,
  });
  assert.equal(envRange.length, 10);
  // Explicit endFrame: undefined & startFrame: 0
  const envUndefEnd = computeWaveformEnvelope(sine, 5, {
    startFrame: 0,
    endFrame: undefined,
  });
  assert.equal(envUndefEnd.length, 5);
  // Edge case: more buckets than samples & NaN endFrame (covers n === 0 branch)
  const tinyEnv = computeWaveformEnvelope(new Float32Array([0.2, -0.4]), 10, {
    startFrame: 0,
    endFrame: 2,
  });
  assert.equal(tinyEnv.length, 10);
  const nanEnv = computeWaveformEnvelope(new Float32Array([0.2, -0.4]), 2, {
    startFrame: 0,
    endFrame: Number.NaN,
  });
  assert.deepEqual(nanEnv[0], { min: 0, max: 0, rms: 0 });
});
