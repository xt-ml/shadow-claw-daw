import { soundfontCache } from "./soundfont-cache.js";

/**
 * Retrieve a cached SoundFont binary buffer by name.
 * @param {string} name
 * @returns {ArrayBuffer | undefined}
 */
export function getCachedSoundfont(name) {
  return soundfontCache.get(name);
}
