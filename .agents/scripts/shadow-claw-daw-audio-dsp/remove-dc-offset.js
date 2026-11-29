import { normalizeChannels } from "./normalize-channels.js";

/**
 * Remove constant DC offset per channel.
 *
 * @param {Float32Array[]} channels
 * @returns {{ channels: Float32Array[], meta: { offsets: number[] } }}
 */
export function removeDcOffset(channels) {
  const chs = normalizeChannels(channels);
  /** @type {number[]} */
  const offsets = [];
  const out = chs.map((ch) => {
    const len = ch.length;
    const dst = new Float32Array(len);
    if (len === 0) {
      offsets.push(0);
      return dst;
    }
    let sum = 0;
    for (let i = 0; i < len; i++) sum += ch[i];
    const mean = sum / len;
    offsets.push(mean);
    for (let i = 0; i < len; i++) {
      dst[i] = Math.max(-1, Math.min(1, ch[i] - mean));
    }
    return dst;
  });
  return { channels: out, meta: { offsets } };
}
