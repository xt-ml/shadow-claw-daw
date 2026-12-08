/** @import { GlobalWithScdaw } from "../types.js" */
import { DawEngine } from "./shadow-claw-daw-engine.js";

const globalWithScdaw = /** @type {GlobalWithScdaw} */ (globalThis);
if (!globalWithScdaw.__scdaw) {
  /** @type {NonNullable<ConstructorParameters<typeof DawEngine>[0]>["audioHost"] | null} */
  let audioHost = null;
  try {
    const audioModuleName = "shadow-claw/audio";
    const audioModule = await import(audioModuleName);
    if (typeof audioModule.getSharedAudioHost === "function") {
      audioHost = audioModule.getSharedAudioHost();
    }
  } catch (_) {}
  globalWithScdaw.__scdaw = new DawEngine({
    audioHost,
  });
}

/**
 * Shared singleton {@link DawEngine} instance attached to `globalThis.__scdaw`.
 *
 * @type {DawEngine}
 */
export const scdaw = globalWithScdaw.__scdaw;
