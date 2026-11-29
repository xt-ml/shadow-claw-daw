import { cloneChannels } from "./clone-channels.js";
import { measureLufs } from "./measure-lufs.js";
import { normalizeChannels } from "./normalize-channels.js";

/**
 * Normalize audio loudness to target LUFS (EBU R128) or target RMS dB.
 *
 * @param {Float32Array[]} channels
 * @param {{ mode?: "lufs"|"rms", targetLufs?: number, targetRmsDb?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: { mode: string, beforeDb: number, targetDb: number, gainAppliedDb: number } }}
 */
export function normalizeLoudnessAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const mode = String(options.mode || "lufs").toLowerCase();
  const sampleRate = Number(options.sampleRate || 44100);
  const targetDb =
    mode === "rms"
      ? Number(options.targetRmsDb ?? -18)
      : Number(options.targetLufs ?? -14);

  let beforeDb;
  if (mode === "rms") {
    let sumSq = 0;
    let totalSamples = 0;
    for (const ch of chs) {
      for (let i = 0; i < ch.length; i++) sumSq += ch[i] * ch[i];
      totalSamples += ch.length;
    }
    const rms = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
    beforeDb = rms > 1e-9 ? 20 * Math.log10(rms) : -Infinity;
  } else {
    beforeDb = measureLufs(chs, sampleRate);
  }

  if (!Number.isFinite(beforeDb)) {
    return {
      channels: cloneChannels(chs),
      meta: { mode, beforeDb, targetDb, gainAppliedDb: 0 },
    };
  }

  const gainAppliedDb = targetDb - beforeDb;
  const factor = Math.pow(10, gainAppliedDb / 20);
  const out = chs.map((ch) => {
    const dst = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      dst[i] = Math.max(-1, Math.min(1, ch[i] * factor));
    }
    return dst;
  });

  return {
    channels: out,
    meta: { mode, beforeDb, targetDb, gainAppliedDb },
  };
}
