import { clamp } from "./clamp.js";
import { normalizeChannels } from "./normalize-channels.js";
import { resampleAudio } from "./resample-audio.js";
import { timeStretchWsola } from "./time-stretch-wsola.js";

/**
 * Pure-JS Pitch Shifter preserving original duration via WSOLA time-stretch
 * by `2^(semitones/12)` followed by Catmull-Rom resampling back to `inLen`.
 *
 * @param {Float32Array[]} channels
 * @param {{ semitones?: number, windowMs?: number, searchMs?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function pitchShiftAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const inLen = chs[0].length;
  const st = clamp(Number(options.semitones ?? 0) || 0, -24, 24);

  if (Math.abs(st) < 1e-6 || inLen < 64) {
    return {
      channels: chs.map((c) => new Float32Array(c)),
      meta: {
        semitones: 0,
        pitchFactor: 1,
        inputFrames: inLen,
        outputFrames: inLen,
      },
    };
  }

  const pitchFactor = Math.pow(2, st / 12);
  const stretched = timeStretchWsola(chs, {
    ratio: pitchFactor,
    windowMs: options.windowMs,
    searchMs: options.searchMs,
    sampleRate: options.sampleRate,
  });
  const resampled = resampleAudio(stretched.channels, {
    rate: pitchFactor,
    targetLength: inLen,
  });

  return {
    channels: resampled.channels,
    meta: {
      semitones: st,
      pitchFactor: Number(pitchFactor.toFixed(6)),
      inputFrames: inLen,
      outputFrames: inLen,
    },
  };
}
