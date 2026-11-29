/** @import { DawFxDevice } from "../types.js" */
import { createWavefolderCurve } from "./create-wavefolder-curve.js";
import { createWaveshaperCurve } from "./create-waveshaper-curve.js";
import { processAutotune } from "./process-autotune.js";
import { processCrusherBuffer } from "./process-crusher-buffer.js";
import { processMaximizer } from "./process-maximizer.js";
import { processStereoTool } from "./process-stereo-tool.js";
import { processTidal } from "./process-tidal.js";
import { processTransientShaper } from "./process-transient-shaper.js";
import { processVocoder } from "./process-vocoder.js";

/**
 * Pure biquad filter processor for offline audio rendering.
 */
function makeOfflineBiquad(
  type,
  freq,
  q = 0.707,
  gainDb = 0,
  sampleRate = 44100,
) {
  const clampedFreq = Math.max(20, Math.min(sampleRate * 0.48, freq || 1000));
  const w0 = (2 * Math.PI * clampedFreq) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const safeQ = Math.max(0.1, q || 0.707);
  const alpha = sinW0 / (2 * safeQ);
  const A = Math.pow(10, (gainDb || 0) / 40);

  let b0 = 1,
    b1 = 0,
    b2 = 0,
    a0 = 1,
    a1 = 0,
    a2 = 0;

  if (type === "highpass") {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === "lowpass") {
    b0 = (1 - cosW0) / 2;
    b1 = 1 - cosW0;
    b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === "bandpass") {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === "peaking") {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  } else if (type === "lowshelf") {
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha);
    b1 = 2 * A * (A - 1 - (A + 1) * cosW0);
    b2 = A * (A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha);
    a0 = A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha;
    a1 = -2 * (A - 1 + (A + 1) * cosW0);
    a2 = A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha;
  } else if (type === "highshelf") {
    const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
    b0 = A * (A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
    b2 = A * (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha);
    a0 = A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha;
    a1 = 2 * (A - 1 - (A + 1) * cosW0);
    a2 = A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha;
  }

  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;

  return {
    processBuffer(buf) {
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      const out = new Float32Array(buf.length);
      for (let i = 0; i < buf.length; i++) {
        const x = buf[i];
        const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        out[i] = y;
      }
      return out;
    },
  };
}
/**
 * Applies a transfer curve (Float32Array) to an audio buffer with dry/wet mix.
 */
function applyTransferCurve(input, curve, mix = 1.0) {
  const len = input.length;
  const out = new Float32Array(len);
  const n = curve.length - 1;
  const m = Math.max(0, Math.min(1, mix));
  for (let i = 0; i < len; i++) {
    const x = Math.max(-1, Math.min(1, input[i]));
    const pos = (x + 1) * 0.5 * n;
    const idx0 = Math.floor(pos);
    const idx1 = Math.min(n, idx0 + 1);
    const frac = pos - idx0;
    const shaped = curve[idx0] * (1 - frac) + curve[idx1] * frac;
    out[i] = input[i] * (1 - m) + shaped * m;
  }
  return out;
}
/**
 * Pure sample-level offline FX chain processor for a track.
 * Runs identically in Node.js and browser offline bounce / mix analysis.
 *
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {DawFxDevice[]} [trackFx=[]]
 * @param {number} [bpm=120]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processTrackOfflineFx(
  left,
  right,
  trackFx = [],
  bpm = 120,
  sampleRate = 44100,
) {
  /** @type {Float32Array} */
  let curL = new Float32Array(left);
  /** @type {Float32Array} */
  let curR = new Float32Array(right || left);

  if (!Array.isArray(trackFx) || trackFx.length === 0) {
    return { outLeft: curL, outRight: curR };
  }

  const stepSec = 60 / Math.max(20, bpm || 120) / 4;

  for (const rawFx of trackFx) {
    if (!rawFx || rawFx.enabled === false) continue;
    /** @type {Record<string, any>} */
    const fx = { ...(rawFx.params || {}), ...rawFx };
    const type = String(fx.type || "").toLowerCase();

    if (type === "fold") {
      const driveDb = fx.driveDb ?? fx.drive ?? 6;
      const mix = fx.mix ?? fx.wet ?? 1.0;
      const curve = createWavefolderCurve(driveDb, 1024);
      curL = applyTransferCurve(curL, curve, mix);
      curR = applyTransferCurve(curR, curve, mix);
    } else if (type === "waveshaper") {
      const driveDb = fx.driveDb ?? fx.drive ?? 6;
      const mix = fx.mix ?? fx.wet ?? 1.0;
      const curve = createWaveshaperCurve(
        fx.equation || "softclip",
        driveDb,
        1024,
      );
      curL = applyTransferCurve(curL, curve, mix);
      curR = applyTransferCurve(curR, curve, mix);
    } else if (type === "crusher") {
      const bits = fx.bits ?? 8;
      const downsample = fx.downsample ?? 1;
      const mix = fx.mix ?? fx.wet ?? 1.0;
      const crushedL = processCrusherBuffer(curL, bits, downsample);
      const crushedR = processCrusherBuffer(curR, bits, downsample);
      for (let i = 0; i < curL.length; i++) {
        curL[i] = curL[i] * (1 - mix) + crushedL[i] * mix;
        curR[i] = curR[i] * (1 - mix) + crushedR[i] * mix;
      }
    } else if (type === "stereotool") {
      const res = processStereoTool(curL, curR, fx.width ?? 1.0, fx.pan ?? 0.0);
      curL = res.outLeft;
      curR = res.outRight;
    } else if (type === "revamp" || type === "eq") {
      const hpFreq = fx.hpFreq ?? 20;
      const lpFreq = fx.lpFreq ?? 18000;
      const lowGain = fx.lowGainDb ?? fx.lowGain ?? 0;
      const midGain = fx.midGainDb ?? fx.midGain ?? 0;
      const highGain = fx.highGainDb ?? fx.highGain ?? 0;
      const midFreq = fx.midFreq ?? 1200;
      const midQ = fx.midQ ?? 1.2;

      if (hpFreq > 22) {
        curL = makeOfflineBiquad(
          "highpass",
          hpFreq,
          0.707,
          0,
          sampleRate,
        ).processBuffer(curL);
        curR = makeOfflineBiquad(
          "highpass",
          hpFreq,
          0.707,
          0,
          sampleRate,
        ).processBuffer(curR);
      }
      if (Math.abs(lowGain) > 0.05) {
        curL = makeOfflineBiquad(
          "lowshelf",
          220,
          0.707,
          lowGain,
          sampleRate,
        ).processBuffer(curL);
        curR = makeOfflineBiquad(
          "lowshelf",
          220,
          0.707,
          lowGain,
          sampleRate,
        ).processBuffer(curR);
      }
      if (Math.abs(midGain) > 0.05) {
        curL = makeOfflineBiquad(
          "peaking",
          midFreq,
          midQ,
          midGain,
          sampleRate,
        ).processBuffer(curL);
        curR = makeOfflineBiquad(
          "peaking",
          midFreq,
          midQ,
          midGain,
          sampleRate,
        ).processBuffer(curR);
      }
      if (Math.abs(highGain) > 0.05) {
        curL = makeOfflineBiquad(
          "highshelf",
          3800,
          0.707,
          highGain,
          sampleRate,
        ).processBuffer(curL);
        curR = makeOfflineBiquad(
          "highshelf",
          3800,
          0.707,
          highGain,
          sampleRate,
        ).processBuffer(curR);
      }
      if (lpFreq < 17900) {
        curL = makeOfflineBiquad(
          "lowpass",
          lpFreq,
          0.707,
          0,
          sampleRate,
        ).processBuffer(curL);
        curR = makeOfflineBiquad(
          "lowpass",
          lpFreq,
          0.707,
          0,
          sampleRate,
        ).processBuffer(curR);
      }
    } else if (type === "filter" || type === "biquad") {
      const fType = fx.filterType || fx.params?.type || "highpass";
      const freq = fx.frequency ?? fx.cutoff ?? 120;
      const q = fx.Q ?? fx.resonance ?? 0.707;
      curL = makeOfflineBiquad(fType, freq, q, 0, sampleRate).processBuffer(
        curL,
      );
      curR = makeOfflineBiquad(fType, freq, q, 0, sampleRate).processBuffer(
        curR,
      );
    } else if (type === "compressor") {
      const threshDb = fx.threshold ?? -12;
      const ratio = Math.max(1, fx.ratio ?? 4);
      const wet = fx.wet ?? fx.mix ?? 1.0;
      const atkCoeff = Math.exp(
        -1 / (Math.max(0.001, fx.attack ?? 0.005) * sampleRate),
      );
      const relCoeff = Math.exp(
        -1 / (Math.max(0.01, fx.release ?? 0.12) * sampleRate),
      );
      let env = 0;
      for (let i = 0; i < curL.length; i++) {
        const peak = Math.max(Math.abs(curL[i]), Math.abs(curR[i]));
        env =
          peak > env
            ? peak + (env - peak) * atkCoeff
            : peak + (env - peak) * relCoeff;
        let g = 1.0;
        const envDb = 20 * Math.log10(Math.max(1e-6, env));
        if (envDb > threshDb) {
          const reducedDb = threshDb + (envDb - threshDb) / ratio;
          g = Math.pow(10, (reducedDb - envDb) / 20);
        }
        curL[i] = curL[i] * (1 - wet) + curL[i] * g * wet;
        curR[i] = curR[i] * (1 - wet) + curR[i] * g * wet;
      }
    } else if (type === "delay") {
      const stepsL = Math.max(1, fx.timeStepsL ?? fx.time ?? 3);
      const stepsR = Math.max(1, fx.timeStepsR ?? fx.time ?? 4);
      const fb = Math.max(0, Math.min(0.92, fx.feedback ?? 0.35));
      const wet = Math.max(0, Math.min(1, fx.wet ?? fx.mix ?? 0.3));
      const delayFramesL = Math.max(
        1,
        Math.round(stepsL * stepSec * sampleRate),
      );
      const delayFramesR = Math.max(
        1,
        Math.round(stepsR * stepSec * sampleRate),
      );
      const bufL = new Float32Array(curL.length);
      const bufR = new Float32Array(curR.length);
      for (let i = 0; i < curL.length; i++) {
        const dL = i >= delayFramesL ? bufL[i - delayFramesL] : 0;
        const dR = i >= delayFramesR ? bufR[i - delayFramesR] : 0;
        bufL[i] = curL[i] + dL * fb;
        bufR[i] = curR[i] + dR * fb;
        curL[i] = Math.max(
          -1,
          Math.min(1, curL[i] * (1 - wet * 0.5) + dL * wet),
        );
        curR[i] = Math.max(
          -1,
          Math.min(1, curR[i] * (1 - wet * 0.5) + dR * wet),
        );
      }
    } else if (type === "reverb") {
      const decay = Math.max(0.1, Math.min(5.0, fx.decay ?? 1.5));
      const damping = Math.max(0, Math.min(1.0, fx.damping ?? 0.5));
      const preDelayFrames = Math.max(
        0,
        Math.round(((fx.preDelayMs ?? 10) / 1000) * sampleRate),
      );
      const wet = Math.max(0, Math.min(1, fx.wet ?? fx.mix ?? 0.25));
      // Multi-tap Schroeder comb reflections for fast offline execution
      const tapMs = [29.7, 37.1, 41.1, 43.7];
      const tapFrames = tapMs.map((ms) =>
        Math.max(1, Math.round((ms / 1000) * sampleRate)),
      );
      const tapGains = tapFrames.map((f) =>
        Math.pow(10, (-3 * (f / sampleRate)) / decay),
      );
      const revL = new Float32Array(curL.length);
      const revR = new Float32Array(curR.length);
      let lpL = 0,
        lpR = 0;
      const damp = 0.2 + (1 - damping) * 0.6;
      for (let i = 0; i < curL.length; i++) {
        const srcIdx = i - preDelayFrames;
        let accL = srcIdx >= 0 ? curL[srcIdx] * 0.35 : 0;
        let accR = srcIdx >= 0 ? curR[srcIdx] * 0.35 : 0;
        for (let t = 0; t < tapFrames.length; t++) {
          const tf = tapFrames[t];
          if (i >= tf) {
            accL += revL[i - tf] * tapGains[t] * 0.24;
            accR += revR[(i - tf) % revR.length] * tapGains[t] * 0.24;
          }
        }
        lpL += damp * (accL - lpL);
        lpR += damp * (accR - lpR);
        revL[i] = lpL;
        revR[i] = lpR;
        curL[i] = Math.max(
          -1,
          Math.min(1, curL[i] * (1 - wet * 0.4) + lpL * wet),
        );
        curR[i] = Math.max(
          -1,
          Math.min(1, curR[i] * (1 - wet * 0.4) + lpR * wet),
        );
      }
    } else if (type === "tidal") {
      const res = processTidal(curL, curR, fx, bpm, sampleRate);
      curL = res.outLeft;
      curR = res.outRight;
    } else if (type === "transient") {
      const res = processTransientShaper(curL, curR, fx, sampleRate);
      curL = res.outLeft;
      curR = res.outRight;
    } else if (type === "maximizer") {
      const res = processMaximizer(curL, curR, fx, sampleRate);
      curL = res.outLeft;
      curR = res.outRight;
    } else if (type === "autotune") {
      const res = processAutotune(curL, curR, fx, sampleRate);
      curL = res.outLeft;
      curR = res.outRight;
    } else if (type === "vocoder") {
      const res = processVocoder(curL, curR, null, null, fx, sampleRate);
      curL = res.outLeft;
      curR = res.outRight;
    }
  }

  return { outLeft: curL, outRight: curR };
}
