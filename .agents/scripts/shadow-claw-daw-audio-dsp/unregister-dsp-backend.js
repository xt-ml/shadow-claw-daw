import { _dspBackends } from "./dsp-backends.js";

/**
 * Remove a registered custom DSP backend.
 * @param {string} opName
 * @returns {boolean}
 */
export function unregisterDspBackend(opName) {
  return _dspBackends.delete(String(opName));
}
