/** @import { DspBackendHandler } from "../types.js" */
import { _dspBackends } from "./dsp-backends.js";

/**
 * Get registered custom DSP backend for an operation, or null.
 * @param {string} opName
 * @returns {DspBackendHandler | null}
 */
export function getDspBackend(opName) {
  return _dspBackends.get(String(opName)) || null;
}
