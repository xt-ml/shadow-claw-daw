import { normalizeChannels } from "./normalize-channels.js";

/**
 * Amplify audio by gainDb with optional clipping guard.
 * @param {Float32Array[]} channels
 * @param {{ gainDb?: number, allowClipping?: boolean }} [options]
 * @returns {{ channels: Float32Array[], meta: { gainDb: number, factor: number, clippedSamples: number } }}
 */
export function amplifyAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const gainDb = Number(options.gainDb ?? 0);
  const allowClipping = Boolean(options.allowClipping);
  const factor = Math.pow(10, gainDb / 20);
  let clippedSamples = 0;

  const out = chs.map((ch) => {
    const dst = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i] * factor;
      if (!allowClipping && (v > 1 || v < -1)) {
        clippedSamples++;
        dst[i] = Math.max(-1, Math.min(1, v));
      } else {
        dst[i] = v;
      }
    }
    return dst;
  });

  return {
    channels: out,
    meta: { gainDb, factor, clippedSamples },
  };
}
