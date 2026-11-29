import { normalizeChannels } from "./normalize-channels.js";

/**
 * Invert phase/polarity of every sample.
 * @param {Float32Array[]} channels
 * @returns {{ channels: Float32Array[], meta: { inverted: true } }}
 */
export function invertAudio(channels) {
  const chs = normalizeChannels(channels);
  const out = chs.map((ch) => {
    const dst = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) dst[i] = -ch[i];
    return dst;
  });
  return { channels: out, meta: { inverted: true } };
}
