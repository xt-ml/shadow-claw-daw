/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */
import { activeSoundfonts } from "./active-soundfonts.js";
import { ensureBundledSoundfontLoaded } from "./ensure-bundled-soundfont-loaded.js";
import { parseSf2 } from "./parse-sf2.js";
import { simplifySoundfont } from "./simplify-soundfont.js";

/**
 * Asynchronously load a bundled SF2 soundfont via Node.js filesystem or browser `fetch`.
 * @param {"drums" | "gm" | "lofi" | string} [type="drums"]
 * @returns {Promise<SimplifiedSoundfont | null>}
 */
export async function loadBundledSoundfontAsync(type = "drums") {
  if (activeSoundfonts.has(type)) return activeSoundfonts.get(type) ?? null;

  const filename = type === "drums" ? "A320U_drums.sf2" : "gm-lofi.sf2";

  const syncLoaded = ensureBundledSoundfontLoaded(type);
  if (syncLoaded) return syncLoaded;

  if (typeof fetch === "function") {
    const urls = [
      `assets/soundfonts/${filename}`,
      `../assets/soundfonts/${filename}`,
      `/assets/soundfonts/${filename}`,
      `pages/resources/assets/soundfonts/${filename}`,
      `/pages/resources/assets/soundfonts/${filename}`,
    ];
    for (const url of urls) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          const parsed = parseSf2(buf);
          const simple = simplifySoundfont(parsed);
          activeSoundfonts.set(type, simple);
          if (type === "gm" || type === "lofi") {
            activeSoundfonts.set("default", simple);
          }
          return simple;
        }
      } catch (_) {}
    }
  }
  return null;
}
