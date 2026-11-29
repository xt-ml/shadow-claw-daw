import { sampleCache } from "./sample-cache.js";

/**
 * Store a decoded AudioBuffer in the pitch sample cache.
 * @param {number} pitch
 * @param {AudioBuffer} audioBuffer
 * @returns {void}
 */
export function setCachedSample(pitch, audioBuffer) {
  sampleCache.set(pitch, audioBuffer);
}
