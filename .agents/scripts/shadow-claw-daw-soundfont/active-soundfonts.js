/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */

/**
 * Registry of loaded SoundFont presets keyed by soundfont name (e.g. "drums", "gm", "default").
 * @type {Map<string, SimplifiedSoundfont>}
 */
export const activeSoundfonts = new Map();
