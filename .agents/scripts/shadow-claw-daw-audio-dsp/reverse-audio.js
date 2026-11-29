import { normalizeChannels } from "./normalize-channels.js";

/**
 * Reverse sample order across all channels.
 * @param {Float32Array[]} channels
 * @returns {{ channels: Float32Array[], meta: { reversed: true } }}
 */
export function reverseAudio(channels) {
  const chs = normalizeChannels(channels);
  const out = chs.map((ch) => {
    const len = ch.length;
    const dst = new Float32Array(len);
    for (let i = 0; i < len; i++) dst[i] = ch[len - 1 - i];
    return dst;
  });
  return { channels: out, meta: { reversed: true } };
}
