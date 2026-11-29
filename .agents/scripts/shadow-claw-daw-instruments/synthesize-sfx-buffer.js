/** @import { AudioContextLike } from "../types.js" */

/** @type {Map<string, AudioBuffer>} */
const sfxBufferCache = new Map();
/**
 * Procedurally synthesizes studio one-shot SFX buffers for the Nano sampler.
 * Supports: "dj-airhorn" (Jamaican dancehall / MLG compressed canister airhorn),
 * "reggae-siren" (dub NJD pitch-modulated siren), "sub-drop", "white-noise-riser", "laser-zap".
 *
 * @param {AudioContextLike} ctx
 * @param {string} [presetName="dj-airhorn"]
 * @param {Record<string, any>} [options={}]
 * @returns {AudioBuffer}
 */
export function synthesizeSfxBuffer(
  ctx,
  presetName = "dj-airhorn",
  options = {},
) {
  const sampleRate = ctx?.sampleRate || 44100;
  const preset = String(presetName || "dj-airhorn").toLowerCase();
  const durationSec = Math.max(
    0.2,
    Number(
      options.duration ??
        (preset === "dj-airhorn"
          ? 0.9
          : preset === "reggae-siren"
            ? 1.2
            : preset === "white-noise-riser"
              ? 1.5
              : 0.8),
    ),
  );
  const cacheKey = `${preset}:${sampleRate}:${durationSec.toFixed(2)}`;
  const cached = sfxBufferCache.get(cacheKey);
  if (!options.force && cached) {
    return cached;
  }

  const numFrames = Math.max(256, Math.round(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, numFrames, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (preset === "dj-airhorn") {
    // Classic Dancehall / MLG Compressed Gas Airhorn (Root F#4 ~ 370 Hz, Horn Bell Cutoff > 580 Hz)
    const baseFreq = Number(options.baseFreq || 370.0);
    // Compressed plastic horn partials: fundamental is weak due to horn flare cutoff;
    // 2nd..7th harmonics + slightly discordant dual-chamber reed ratios dominate 1.2kHz-3.5kHz
    const partials = [
      { ratio: 1.0, amp: 0.08, pan: 0.0 },
      { ratio: 1.256, amp: 0.14, pan: -0.25 },
      { ratio: 1.498, amp: 0.16, pan: 0.25 },
      { ratio: 2.0, amp: 0.55, pan: -0.1 },
      { ratio: 2.009, amp: 0.42, pan: 0.15 },
      { ratio: 2.512, amp: 0.38, pan: -0.2 },
      { ratio: 3.0, amp: 0.48, pan: 0.1 },
      { ratio: 4.0, amp: 0.62, pan: -0.15 },
      { ratio: 5.0, amp: 0.58, pan: 0.2 },
      { ratio: 5.98, amp: 0.46, pan: -0.1 },
      { ratio: 7.02, amp: 0.32, pan: 0.1 },
      { ratio: 8.0, amp: 0.22, pan: 0.0 },
    ];
    const phases = new Float64Array(partials.length);

    // Deterministic PRNG for consistent air turbulence across runs
    let rng = 0x13579bdf;
    const nextNoise = () => {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      return (rng / 0xffffffff) * 2 - 1;
    };

    const scoopEndSec = 0.032; // 32ms valve pressure rise scoop
    const sagStartSec = durationSec * 0.56; // Final 44% canister pressure drop sag

    for (let i = 0; i < numFrames; i++) {
      const t = i / sampleRate;

      // Pitch contour in semitones:
      // 1) Initial upward air-valve pressure scoop (-2.2 st -> 0 st)
      // 2) High-pressure diaphragm flutter (+-0.12 st @ 29 Hz)
      // 3) Classic end-of-blast downward pitch sag (0 st -> -3.8 st)
      let pitchSt = 0;
      if (t < scoopEndSec) {
        const u = 1 - t / scoopEndSec;
        pitchSt -= 2.2 * u * u;
      }
      if (t > sagStartSec) {
        const u = (t - sagStartSec) / Math.max(0.01, durationSec - sagStartSec);
        pitchSt -= 3.8 * Math.pow(u, 1.35);
      }
      pitchSt += 0.11 * Math.sin(2 * Math.PI * 29.0 * t);

      const freqMult = Math.pow(2, pitchSt / 12);
      const instFreq = baseFreq * freqMult;

      // Amplitude contour: instant blast attack, hard plateau, natural pressure decay on sag
      let env = 1.0;
      if (t < 0.005) {
        env = t / 0.005;
      } else if (t > sagStartSec) {
        const u = (t - sagStartSec) / Math.max(0.01, durationSec - sagStartSec);
        env = Math.max(0.0, 1.0 - 0.72 * Math.pow(u, 1.4));
      }

      let sigL = 0;
      let sigR = 0;
      for (let p = 0; p < partials.length; p++) {
        const part = partials[p];
        phases[p] += (2 * Math.PI * instFreq * part.ratio) / sampleRate;
        const s = Math.sin(phases[p]) * part.amp;
        sigL += s * (1 - Math.max(0, part.pan));
        sigR += s * (1 + Math.min(0, part.pan));
      }

      // Pressurized air turbulence modulated by diaphragm opening
      const airBurst = t < 0.025 ? 0.32 * (1 - t / 0.025) : 0.12;
      const nL = nextNoise() * airBurst * (0.5 + 0.5 * Math.abs(sigL));
      const nR = nextNoise() * airBurst * (0.5 + 0.5 * Math.abs(sigR));

      // Non-linear diaphragm clipping inside horn throat
      left[i] = Math.tanh((sigL + nL) * 2.4) * env;
      right[i] = Math.tanh((sigR + nR) * 2.4) * env;
    }

    // Apply acoustic horn bell filtering:
    // Steep 2-stage highpass at 620 Hz (eliminates all <400Hz foghorn mud)
    // + resonant horn flare formant peak at 2150 Hz
    const applyBiquadInPlace = (arr, type, freq, q, gainDb = 0) => {
      const w0 = (2 * Math.PI * freq) / sampleRate;
      const cosW0 = Math.cos(w0);
      const sinW0 = Math.sin(w0);
      const alpha = sinW0 / (2 * q);
      const A = Math.pow(10, gainDb / 40);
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
      } else if (type === "peaking") {
        b0 = 1 + alpha * A;
        b1 = -2 * cosW0;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cosW0;
        a2 = 1 - alpha / A;
      } else if (type === "lowpass") {
        b0 = (1 - cosW0) / 2;
        b1 = 1 - cosW0;
        b2 = (1 - cosW0) / 2;
        a0 = 1 + alpha;
        a1 = -2 * cosW0;
        a2 = 1 - alpha;
      }
      const nb0 = b0 / a0,
        nb1 = b1 / a0,
        nb2 = b2 / a0,
        na1 = a1 / a0,
        na2 = a2 / a0;
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      for (let i = 0; i < arr.length; i++) {
        const x = arr[i];
        const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        arr[i] = y;
      }
    };

    for (const ch of [left, right]) {
      applyBiquadInPlace(ch, "highpass", 620, 0.85);
      applyBiquadInPlace(ch, "highpass", 620, 0.85);
      applyBiquadInPlace(ch, "peaking", 2150, 2.2, 8.5);
      applyBiquadInPlace(ch, "peaking", 3100, 2.5, 5.0);
      applyBiquadInPlace(ch, "lowpass", 7500, 0.707);
    }

    // Normalize peak to 0.92
    let maxPeak = 1e-6;
    for (let i = 0; i < numFrames; i++) {
      const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
      if (m > maxPeak) maxPeak = m;
    }
    const normGain = 0.92 / maxPeak;
    for (let i = 0; i < numFrames; i++) {
      left[i] *= normGain;
      right[i] *= normGain;
    }
  } else if (preset === "reggae-siren") {
    // Classic Jamaican King Tubby / NJD Dub Siren (LFO square/triangle sweep 550Hz..1450Hz)
    let phase = 0;
    for (let i = 0; i < numFrames; i++) {
      const t = i / sampleRate;
      const lfo = Math.sin(2 * Math.PI * 5.5 * t);
      const freq = 920 + 420 * lfo;
      phase += (2 * Math.PI * freq) / sampleRate;
      const sq = Math.tanh(Math.sin(phase) * 4.0) * 0.8;
      const env = t < 0.01 ? t / 0.01 : Math.min(1, (durationSec - t) / 0.08);
      left[i] = sq * env;
      right[i] = sq * env;
    }
  } else if (preset === "sub-drop") {
    let phase = 0;
    for (let i = 0; i < numFrames; i++) {
      const t = i / sampleRate;
      const freq = 110 * Math.pow(0.28, t / durationSec);
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.max(0, 1 - t / durationSec);
      const s = Math.tanh(Math.sin(phase) * 1.6) * env;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === "laser-zap") {
    let phase = 0;
    for (let i = 0; i < numFrames; i++) {
      const t = i / sampleRate;
      const freq = 2400 * Math.exp(-8.5 * (t / durationSec)) + 90;
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.max(0, 1 - t / durationSec);
      left[i] = Math.sin(phase) * env * 0.85;
      right[i] = left[i];
    }
  } else {
    // white-noise-riser
    for (let i = 0; i < numFrames; i++) {
      const u = i / numFrames;
      const env = u * u;
      left[i] = (Math.random() * 2 - 1) * env * 0.7;
      right[i] = (Math.random() * 2 - 1) * env * 0.7;
    }
  }

  sfxBufferCache.set(cacheKey, buffer);
  return buffer;
}
