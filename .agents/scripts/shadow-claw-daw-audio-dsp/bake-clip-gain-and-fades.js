/** @import { DawAudioClip } from "../types.js" */
import { evaluateClipGainEnvelope } from "../shadow-claw-daw/evaluate-clip-gain-envelope.js";
import { normalizeChannels } from "./normalize-channels.js";

/**
 * Bake clip gain, fade-in, fade-out, and gainEnvelope directly into PCM buffers.
 *
 * @param {Float32Array[]} channels
 * @param {Partial<DawAudioClip>} [clip]
 * @param {number} [sampleRate=44100]
 * @returns {{ channels: Float32Array[], meta: { baked: true } }}
 */
export function bakeClipGainAndFades(channels, clip = {}, sampleRate = 44100) {
  const chs = normalizeChannels(channels);
  const fs = Math.max(1, Number(sampleRate) || 44100);
  const out = chs.map((ch) => {
    const len = ch.length;
    const durSec = len / fs;
    const dst = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / fs;
      const g = evaluateClipGainEnvelope(clip, t, durSec);
      dst[i] = Math.max(-1, Math.min(1, ch[i] * g));
    }
    return dst;
  });
  return { channels: out, meta: { baked: true } };
}
