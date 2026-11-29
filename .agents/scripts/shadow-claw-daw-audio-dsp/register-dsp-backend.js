/** @import { DspBackendHandler } from "../types.js" */
import { _dspBackends } from "./dsp-backends.js";

/**
 * Register a custom DSP backend (e.g. WASM or Web Worker accelerator) for an operation.
 * @param {string} opName
 * @param {DspBackendHandler} handler - (channels, params, sampleRate) => { channels, meta }
 * @returns {void}
 */
export function registerDspBackend(opName, handler) {
  if (!opName || typeof handler !== "function") {
    throw new Error("registerDspBackend requires opName and handler function");
  }
  _dspBackends.set(String(opName), handler);
}
