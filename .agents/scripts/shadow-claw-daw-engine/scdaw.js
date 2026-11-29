/** @import { GlobalWithScdaw } from "../types.js" */
import { DawEngine } from "./shadow-claw-daw-engine.js";

const globalWithScdaw = /** @type {GlobalWithScdaw} */ (globalThis);
if (!globalWithScdaw.__scdaw) {
  globalWithScdaw.__scdaw = new DawEngine();
}

/**
 * Shared singleton {@link DawEngine} instance attached to `globalThis.__scdaw`.
 *
 * @type {DawEngine}
 */
export const scdaw = globalWithScdaw.__scdaw;
