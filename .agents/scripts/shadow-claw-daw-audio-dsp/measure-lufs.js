import { normalizeChannels } from "./normalize-channels.js";

function makeEbuR128Filters(sampleRate) {
  const fs = Math.max(8000, Number(sampleRate) || 44100);
  // Stage 1: High-shelf pre-filter (+4 dB above ~1682 Hz)
  const db = 3.999843853973347;
  const f0Pre = 1681.974450955533;
  const qPre = 0.7071752369554196;
  const kPre = Math.tan((Math.PI * f0Pre) / fs);
  const vh = Math.pow(10, db / 20);
  const vb = Math.pow(vh, 0.4996667741545416);
  const a0Pre = 1 + kPre / qPre + kPre * kPre;

  const b0_1 = (vh + (vb * kPre) / qPre + kPre * kPre) / a0Pre;
  const b1_1 = (2 * (kPre * kPre - vh)) / a0Pre;
  const b2_1 = (vh - (vb * kPre) / qPre + kPre * kPre) / a0Pre;
  const a1_1 = (2 * (kPre * kPre - 1)) / a0Pre;
  const a2_1 = (1 - kPre / qPre + kPre * kPre) / a0Pre;

  // Stage 2: High-pass RLB weighting filter (~38.14 Hz)
  const f0Hp = 38.13547087602444;
  const qHp = 0.5003270373238773;
  const kHp = Math.tan((Math.PI * f0Hp) / fs);
  const a0Hp = 1 + kHp / qHp + kHp * kHp;

  const b0_2 = 1 / a0Hp;
  const b1_2 = -2 / a0Hp;
  const b2_2 = 1 / a0Hp;
  const a1_2 = (2 * (kHp * kHp - 1)) / a0Hp;
  const a2_2 = (1 - kHp / qHp + kHp * kHp) / a0Hp;

  return {
    b0_1,
    b1_1,
    b2_1,
    a1_1,
    a2_1,
    b0_2,
    b1_2,
    b2_2,
    a1_2,
    a2_2,
  };
}
function applyKWeighting(samples, coeffs) {
  const len = samples.length;
  const out = new Float64Array(len);
  let x1_1 = 0,
    x2_1 = 0,
    y1_1 = 0,
    y2_1 = 0;
  let x1_2 = 0,
    x2_2 = 0,
    y1_2 = 0,
    y2_2 = 0;

  for (let i = 0; i < len; i++) {
    const x = samples[i];
    const y1 =
      coeffs.b0_1 * x +
      coeffs.b1_1 * x1_1 +
      coeffs.b2_1 * x2_1 -
      coeffs.a1_1 * y1_1 -
      coeffs.a2_1 * y2_1;
    x2_1 = x1_1;
    x1_1 = x;
    y2_1 = y1_1;
    y1_1 = y1;

    const y2 =
      coeffs.b0_2 * y1 +
      coeffs.b1_2 * x1_2 +
      coeffs.b2_2 * x2_2 -
      coeffs.a1_2 * y1_2 -
      coeffs.a2_2 * y2_2;
    x2_2 = x1_2;
    x1_2 = y1;
    y2_2 = y1_2;
    y1_2 = y2;

    out[i] = y2;
  }
  return out;
}
/**
 * Measure integrated LUFS loudness per ITU-R BS.1770 / EBU R128.
 *
 * @param {Float32Array[]} channels
 * @param {number} [sampleRate=44100]
 * @returns {number} Integrated loudness in LUFS (-Infinity for silence)
 */
export function measureLufs(channels, sampleRate = 44100) {
  const chs = normalizeChannels(channels);
  const len = chs[0]?.length || 0;
  if (len === 0) return -Infinity;

  const fs = Math.max(8000, Number(sampleRate) || 44100);
  const coeffs = makeEbuR128Filters(fs);
  const weighted = chs.map((ch) => applyKWeighting(ch, coeffs));

  const powerSum = new Float64Array(len);
  for (let c = 0; c < weighted.length; c++) {
    const w = weighted[c];
    for (let i = 0; i < len; i++) {
      powerSum[i] += w[i] * w[i];
    }
  }

  const blockSize = Math.max(1, Math.round(0.4 * fs));
  const hopSize = Math.max(1, Math.round(0.1 * fs));
  /** @type {number[]} */
  const blocks = [];

  if (len < blockSize) {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += powerSum[i];
    blocks.push(sum / len);
  } else {
    for (let start = 0; start + blockSize <= len; start += hopSize) {
      let sum = 0;
      for (let i = 0; i < blockSize; i++) sum += powerSum[start + i];
      blocks.push(sum / blockSize);
    }
  }

  const absThresholdLinear = Math.pow(10, (-70 + 0.691) / 10);
  const absGated = blocks.filter((z) => z > absThresholdLinear);
  if (absGated.length === 0) return -Infinity;

  const avgAbs = absGated.reduce((a, b) => a + b, 0) / absGated.length;
  const gammaR = -0.691 + 10 * Math.log10(avgAbs) - 10;
  const relThresholdLinear = Math.pow(10, (gammaR + 0.691) / 10);

  const relGated = absGated.filter((z) => z > relThresholdLinear);
  if (relGated.length === 0) return -Infinity;

  const avgRel = relGated.reduce((a, b) => a + b, 0) / relGated.length;
  return -0.691 + 10 * Math.log10(avgRel);
}
