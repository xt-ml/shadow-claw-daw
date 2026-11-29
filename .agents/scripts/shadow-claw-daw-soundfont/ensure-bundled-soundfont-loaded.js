/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */
import { activeSoundfonts } from "./active-soundfonts.js";
import { parseSf2 } from "./parse-sf2.js";
import { simplifySoundfont } from "./simplify-soundfont.js";

/**
 * Synchronously load a bundled SF2 soundfont from disk in Node.js environments if not already cached.
 * @param {"drums" | "gm" | "lofi" | string} [type="drums"]
 * @returns {SimplifiedSoundfont | null}
 */
export function ensureBundledSoundfontLoaded(type = "drums") {
  if (activeSoundfonts.has(type)) return activeSoundfonts.get(type) ?? null;

  const filename = type === "drums" ? "A320U_drums.sf2" : "gm-lofi.sf2";

  if (typeof process !== "undefined" && process.versions?.node) {
    try {
      // Synchronous filesystem loading in Node.js via process.getBuiltinModule
      const getModule = (/** @type {string} */ name) => {
        if (typeof process.getBuiltinModule === "function") {
          return process.getBuiltinModule(name);
        }
        const g = /** @type {any} */ (globalThis);
        if (typeof g.require === "function") {
          return g.require(name);
        }
        return null;
      };
      const fs = getModule("node:fs");
      const path = getModule("node:path");
      if (fs && path) {
        const candidates = [
          path.resolve(
            process.cwd(),
            "pages/resources/assets/soundfonts",
            filename,
          ),
          path.resolve(
            "/packages/xt-ml/shadow-claw-daw/pages/resources/assets/soundfonts",
            filename,
          ),
          path.resolve(
            process.cwd(),
            "pages/resources/assets/soundfonts/A320U.sf2",
          ),
          path.resolve(
            "/packages/xt-ml/shadow-claw-daw/pages/resources/assets/soundfonts/A320U.sf2",
          ),
        ];
        for (const p of candidates) {
          if (fs.existsSync(p)) {
            const buf = fs.readFileSync(p).buffer;
            const parsed = parseSf2(buf);
            const simple = simplifySoundfont(parsed);
            activeSoundfonts.set(type, simple);
            if (type === "gm" || type === "lofi") {
              activeSoundfonts.set("default", simple);
            }
            return simple;
          }
        }
      }
    } catch (_) {}
  }
  return null;
}
