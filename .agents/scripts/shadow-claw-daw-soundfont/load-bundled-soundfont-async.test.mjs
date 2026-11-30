import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { activeSoundfonts } from "./active-soundfonts.js";
import { ensureBundledSoundfontLoaded } from "./ensure-bundled-soundfont-loaded.js";
import { loadBundledSoundfontAsync } from "./load-bundled-soundfont-async.js";
import { parseSf2 } from "./parse-sf2.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../../..");

describe("loadBundledSoundfontAsync & parseSf2 guards", () => {
  it("handles fetch fallback when builtin fs is unavailable and rejects malformed sf2", async () => {
    const sf2Path = path.resolve(
      PROJECT_ROOT,
      "pages/resources/assets/soundfonts/gm-lofi.sf2",
    );
    const sf2Bytes = fs.existsSync(sf2Path) ? fs.readFileSync(sf2Path) : null;
    const origGetBuiltin = process.getBuiltinModule;
    const origFetch = globalThis.fetch;
    try {
      process.getBuiltinModule = undefined;
      assert.equal(ensureBundledSoundfontLoaded("nonexistent-sync-test"), null);

      if (sf2Bytes) {
        let calls = 0;
        globalThis.fetch = async () => {
          calls++;
          if (calls === 1) throw new Error("network");
          if (calls === 2) return { ok: false, status: 404 };
          return {
            ok: true,
            arrayBuffer: async () =>
              sf2Bytes.buffer.slice(
                sf2Bytes.byteOffset,
                sf2Bytes.byteOffset + sf2Bytes.byteLength,
              ),
          };
        };
        activeSoundfonts.delete("lofi-fetch-test");
        const loaded = await loadBundledSoundfontAsync("lofi-fetch-test");
        assert.ok(loaded && loaded.presets.length > 0);
        activeSoundfonts.delete("lofi-fetch-test");
      }

      globalThis.fetch = async () => ({ ok: false, status: 404 });
      const missing = await loadBundledSoundfontAsync("missing-fetch-test");
      assert.equal(missing, null);
    } finally {
      process.getBuiltinModule = origGetBuiltin;
      globalThis.fetch = origFetch;
      activeSoundfonts.delete("lofi-fetch-test");
      activeSoundfonts.delete("missing-fetch-test");
      activeSoundfonts.delete("nonexistent-sync-test");
    }

    // parseSf2 error guards
    assert.throws(() => parseSf2(new ArrayBuffer(4)));
  });
});
