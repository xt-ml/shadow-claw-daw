import { soundfontCache } from "./soundfont-cache.js";

/**
 * Clear all cached SoundFont binary buffers.
 * @returns {void}
 */
export function clearSoundfontCache() {
  soundfontCache.clear();
}
