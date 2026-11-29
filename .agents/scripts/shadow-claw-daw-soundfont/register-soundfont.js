/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */
import { activeSoundfonts } from "./active-soundfonts.js";

/**
 * Register a simplified SoundFont in the shared active SoundFont registry.
 * @param {string} name
 * @param {SimplifiedSoundfont} simpleSoundfont
 * @returns {void}
 */
export function registerSoundfont(name, simpleSoundfont) {
  activeSoundfonts.set(name, simpleSoundfont);
}
