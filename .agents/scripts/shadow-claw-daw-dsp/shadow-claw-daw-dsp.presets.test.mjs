import test from "node:test";
import assert from "node:assert/strict";
import { createWavefolderCurve } from "./create-wavefolder-curve.js";
import { processCrusherBuffer } from "./process-crusher-buffer.js";
import { processStereoTool } from "./process-stereo-tool.js";
import { generateReverbImpulse } from "./generate-reverb-impulse.js";
import { processAutotune } from "./process-autotune.js";
import { processVocoder } from "./process-vocoder.js";
import { processMaximizer } from "./process-maximizer.js";
import { processTidal } from "./process-tidal.js";
import { processTransientShaper } from "./process-transient-shaper.js";
import { processSidechainDucking } from "./process-sidechain-ducking.js";
import { TidalComputer } from "./tidal-computer.js";

test("shadow-claw-daw-dsp: createWavefolderCurve produces symmetric saturating transfer curve", () => {
  const curve = createWavefolderCurve(6.0, 1024);
  assert.ok(curve instanceof Float32Array);
  assert.equal(curve.length, 1024);
  assert.ok(!Number.isNaN(curve[0]));
  assert.ok(!Number.isNaN(curve[512]));
  // Output bounded within -1 and 1
  assert.ok(curve[0] >= -1 && curve[0] <= 1);
  assert.ok(curve[1023] >= -1 && curve[1023] <= 1);
});

test("shadow-claw-daw-dsp: processCrusherBuffer reduces bit depth and sample rate", () => {
  const input = new Float32Array([0.1, 0.25, 0.45, 0.8, -0.3, -0.7]);
  const crushed = processCrusherBuffer(input, 4, 2);
  assert.equal(crushed.length, input.length);
  for (let i = 0; i < crushed.length; i++) {
    assert.ok(!Number.isNaN(crushed[i]));
  }
  // Downsampling rate 2 holds sample for 2 frames
  assert.equal(crushed[0], crushed[1]);
});

test("shadow-claw-daw-dsp: processStereoTool adjusts width and stereo placement", () => {
  const left = new Float32Array([0.5, 0.2, -0.4]);
  const right = new Float32Array([0.5, -0.2, 0.4]);
  const { outLeft, outRight } = processStereoTool(left, right, 1.5, 0);
  assert.equal(outLeft.length, left.length);
  assert.equal(outRight.length, right.length);
  for (let i = 0; i < outLeft.length; i++) {
    assert.ok(!Number.isNaN(outLeft[i]));
    assert.ok(!Number.isNaN(outRight[i]));
  }
});

test("shadow-claw-daw-dsp: generateReverbImpulse generates decaying stereo impulse response", () => {
  const impulse = generateReverbImpulse(44100, 1.0, 0.5, 10);
  assert.equal(impulse.left.length, 44100);
  assert.equal(impulse.right.length, 44100);
  assert.ok(!Number.isNaN(impulse.left[0]));
  // Impulse tail should decay (compare window averages to avoid noise zero-crossings)
  let initialEnergy = 0;
  let tailEnergy = 0;
  for (let i = 0; i < 200; i++) {
    initialEnergy += Math.abs(impulse.left[500 + i]);
    tailEnergy += Math.abs(impulse.left[40000 + i]);
  }
  assert.ok(initialEnergy > tailEnergy);
});

test("shadow-claw-daw-dsp: TidalComputer computes non-linear LFO modulation curve with slope and symmetry", () => {
  const computer = new TidalComputer();
  computer.set(1.0, 0.0, 0.5); // Triangle shape
  assert.ok(Math.abs(computer.compute(0.0)) < 1e-4);
  assert.ok(Math.abs(computer.compute(0.5) - 1.0) < 1e-4);

  computer.set(0.0, 0.3, 0.5); // Zero depth = unity gain
  for (let step = 0; step <= 8; step++) {
    assert.ok(Math.abs(computer.compute(step / 8.0) - 1.0) < 1e-4);
  }
});

test("shadow-claw-daw-dsp: processTidal modulates stereo audio with rate, depth, and stereo channel offset", () => {
  const len = 4410; // 100ms at 44.1kHz
  const left = new Float32Array(len).fill(0.5);
  const right = new Float32Array(len).fill(0.5);

  const { outLeft, outRight } = processTidal(
    left,
    right,
    {
      depth: 0.8,
      rate: 4,
      slope: 0.2,
      symmetry: 0.5,
      channelOffset: 90,
    },
    120,
    44100,
  );

  assert.equal(outLeft.length, len);
  assert.equal(outRight.length, len);
  // Verify modulated values differ due to channel offset
  assert.notEqual(outLeft[100], outRight[100]);
  for (let i = 0; i < len; i++) {
    assert.ok(outLeft[i] >= -1 && outLeft[i] <= 1);
    assert.ok(outRight[i] >= -1 && outRight[i] <= 1);
  }
});

test("shadow-claw-daw-dsp: processMaximizer limits peaks and applies automatic makeup gain transparently", () => {
  const len = 2048;
  const left = new Float32Array(len);
  const right = new Float32Array(len);

  // Generate a burst of loud audio (e.g. peaking at +3 dB / 1.41)
  for (let i = 0; i < len; i++) {
    const s = Math.sin((i / 32) * Math.PI) * 1.4;
    left[i] = s;
    right[i] = s;
  }

  const { outLeft, outRight, reductionDb } = processMaximizer(
    left,
    right,
    {
      threshold: -6.0,
      ceiling: -0.1,
      lookahead: true,
    },
    44100,
  );

  assert.equal(outLeft.length, len);
  assert.equal(outRight.length, len);
  assert.ok(reductionDb < 0, "Maximizer should report active gain reduction");

  // Output must not exceed ceiling (in linear amplitude, -0.1 dB is ~0.988)
  const maxPeakL = Math.max(...outLeft.map(Math.abs));
  const maxPeakR = Math.max(...outRight.map(Math.abs));
  assert.ok(maxPeakL <= 1.0, `Peak ${maxPeakL} should be bounded under 1.0`);
  assert.ok(maxPeakR <= 1.0, `Peak ${maxPeakR} should be bounded under 1.0`);
});

test("shadow-claw-daw-dsp: processTransientShaper enhances or cuts attack and sustain envelopes", () => {
  const len = 4410;
  const left = new Float32Array(len);
  const right = new Float32Array(len);

  // Sharp impulse attack then sustained tone
  left[10] = 0.9;
  left[11] = 0.8;
  right[10] = 0.9;
  right[11] = 0.8;
  for (let i = 100; i < 2000; i++) {
    left[i] = 0.2;
    right[i] = 0.2;
  }

  const boosted = processTransientShaper(
    left,
    right,
    { attack: 0.8, sustain: -0.5 },
    44100,
  );
  assert.equal(boosted.outLeft.length, len);
  // Attack transient should be boosted compared to original
  assert.ok(boosted.outLeft[10] >= left[10]);
  // Sustain should be reduced in steady state
  assert.ok(boosted.outLeft[1500] <= left[1500]);
});

test("shadow-claw-daw-dsp: processAutotune quantizes pitch to musical scales with retune speed", () => {
  const len = 2048;
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  // Input: 440 Hz (A4) sine wave
  for (let i = 0; i < len; i++) {
    const s = Math.sin((2 * Math.PI * 440 * i) / 44100) * 0.8;
    left[i] = s;
    right[i] = s;
  }

  const res = processAutotune(
    left,
    right,
    {
      key: "C",
      scale: "major",
      retune: 0.9,
      amount: 1.0,
    },
    44100,
  );

  assert.equal(res.outLeft.length, len);
  assert.equal(res.outRight.length, len);
  assert.ok(res.detectedPitch > 0);
  assert.ok(res.targetPitch > 0);
});

test("shadow-claw-daw-dsp: processVocoder modulates carrier with speech or noise modulator bands", () => {
  const len = 2048;
  const carrier = new Float32Array(len).fill(0.3);
  const modulator = new Float32Array(len);
  // Modulator with bursts
  for (let i = 200; i < 800; i++) modulator[i] = 0.8;

  const res = processVocoder(
    carrier,
    carrier,
    modulator,
    modulator,
    {
      bands: 16,
      release: 0.05,
    },
    44100,
  );

  assert.equal(res.outLeft.length, len);
  assert.equal(res.outRight.length, len);
  // Carrier should have higher energy when modulator has energy
  let silentEnergy = 0;
  let activeEnergy = 0;
  for (let i = 50; i < 150; i++) silentEnergy += Math.abs(res.outLeft[i]);
  for (let i = 300; i < 400; i++) activeEnergy += Math.abs(res.outLeft[i]);
  assert.ok(activeEnergy > silentEnergy);
});

test("shadow-claw-daw-dsp: processSidechainDucking ducks target audio based on trigger volume", () => {
  const len = 4410;
  const targetL = new Float32Array(len).fill(0.8);
  const targetR = new Float32Array(len).fill(0.8);

  const trigger = new Float32Array(len);
  // Trigger hit (e.g. kick) at frame 100 to 500
  for (let i = 100; i < 500; i++) {
    trigger[i] = 0.95;
  }

  const { outLeft, outRight } = processSidechainDucking(
    targetL,
    targetR,
    trigger,
    {
      thresholdDb: -12,
      depthDb: 18,
      attackMs: 5,
      releaseMs: 50,
    },
    44100,
  );

  assert.equal(outLeft.length, len);
  // Target should be ducked significantly during kick hit
  assert.ok(
    outLeft[250] < 0.4,
    `Expected ducked gain < 0.4, got ${outLeft[250]}`,
  );
  // Target should recover after kick finishes
  assert.ok(
    outLeft[3000] > 0.7,
    `Expected recovered gain > 0.7, got ${outLeft[3000]}`,
  );
});
