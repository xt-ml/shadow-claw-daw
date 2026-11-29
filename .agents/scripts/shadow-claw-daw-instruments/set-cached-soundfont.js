import { soundfontCache } from "./soundfont-cache.js";

/**
 * Cache a SoundFont binary buffer by name.
 * @param {string} name
 * @param {ArrayBuffer} arrayBuffer
 * @returns {void}
 */
export function setCachedSoundfont(name, arrayBuffer) {
  soundfontCache.set(name, arrayBuffer);
}
