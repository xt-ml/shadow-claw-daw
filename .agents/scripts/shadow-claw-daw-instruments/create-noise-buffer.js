/** @import { AudioContextLike } from "../types.js" */

/**
 * Create a mono white-noise AudioBuffer of `durationSec` seconds.
 * @param {AudioContextLike} ctx
 * @param {number} [durationSec=0.5]
 * @returns {AudioBuffer}
 */
export function createNoiseBuffer(ctx, durationSec = 0.5) {
  const sampleRate = ctx.sampleRate || 44100;
  const numFrames = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, numFrames, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < numFrames; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
