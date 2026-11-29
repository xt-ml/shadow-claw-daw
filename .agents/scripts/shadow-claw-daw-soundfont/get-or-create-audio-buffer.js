/** @import { AudioContextLike, SimpleSoundfontSample } from "../types.js" */

/** @type {WeakMap<AudioContextLike, Map<SimpleSoundfontSample, AudioBuffer>>} */
const bufferCache = new WeakMap();

/**
 * Retrieve or construct a cached Web Audio AudioBuffer for a SoundFont sample.
 * @param {AudioContextLike | null | undefined} ctx
 * @param {SimpleSoundfontSample | null | undefined} sample
 * @returns {AudioBuffer | null}
 */
export function getOrCreateAudioBuffer(ctx, sample) {
  if (
    !ctx ||
    typeof ctx.createBuffer !== "function" ||
    !sample ||
    !sample.pcm
  ) {
    return null;
  }
  let ctxMap = bufferCache.get(ctx);
  if (!ctxMap) {
    ctxMap = new Map();
    bufferCache.set(ctx, ctxMap);
  }
  let audioBuf = ctxMap.get(sample);
  if (audioBuf) return audioBuf;

  const pcm = sample.pcm;
  audioBuf = ctx.createBuffer(1, pcm.length, sample.sampleRate || 44100);
  try {
    if (typeof audioBuf.copyToChannel === "function") {
      audioBuf.copyToChannel(/** @type {Float32Array<ArrayBuffer>} */ (pcm), 0);
    } else if (typeof audioBuf.getChannelData === "function") {
      const channel = audioBuf.getChannelData(0);
      if (channel && typeof channel.set === "function") {
        channel.set(pcm);
      }
    }
  } catch (_) {}
  ctxMap.set(sample, audioBuf);
  return audioBuf;
}
