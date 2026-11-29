import { _dspBackends } from "./dsp-backends.js";

/**
 * List all registered custom DSP backend operation names.
 * @returns {string[]}
 */
export function listDspBackends() {
  return Array.from(_dspBackends.keys());
}
