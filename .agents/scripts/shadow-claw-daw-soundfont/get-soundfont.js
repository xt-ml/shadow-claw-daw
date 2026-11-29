/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */
import { activeSoundfonts } from "./active-soundfonts.js";

/**
 * Retrieve a loaded SoundFont by name, falling back to `"default"` for non-drum banks.
 * @param {string} [name="default"]
 * @returns {SimplifiedSoundfont | null}
 */
export function getSoundfont(name = "default") {
  if (name === "drums") {
    return activeSoundfonts.get("drums") || null;
  }
  return activeSoundfonts.get(name) || activeSoundfonts.get("default") || null;
}
