import { normalizeChannels } from "./normalize-channels.js";

/**
 * Deep-clone an array of PCM channel buffers.
 * @param {Float32Array[]} channels
 * @returns {Float32Array[]}
 */
export function cloneChannels(channels) {
  return normalizeChannels(channels).map((ch) => new Float32Array(ch));
}
