import { sampleCache } from "./sample-cache.js";

/**
 * Retrieve a cached AudioBuffer for a MIDI pitch.
 * @param {number} pitch
 * @returns {AudioBuffer | undefined}
 */
export function getCachedSample(pitch) {
  return sampleCache.get(pitch);
}
