/** @import { WasmDspBackendOptions, WasmDspBackendResult } from "../types.js" */
import { registerDspBackend } from "../shadow-claw-daw-audio-dsp/register-dsp-backend.js";
import { unregisterDspBackend } from "../shadow-claw-daw-audio-dsp/unregister-dsp-backend.js";

/**
 * Optional Rust/WASM DSP module loader & backend registrar.
 * Accepts an instantiated WebAssembly instance, compiled Module, raw WASM bytes,
 * or fetch URL alongside an `adapter(wasmInstance)` mapping op names -> handlers.
 * Gracefully falls back to pure JS on invalid binaries or unsupported environments.
 *
 * @param {WasmDspBackendOptions} [options]
 * @returns {Promise<WasmDspBackendResult>}
 */
export async function loadWasmDspBackend(options = {}) {
  try {
    /** @type {WebAssembly.Instance | Record<string, any> | null} */
    let wasmInstance = options.instance || null;
    const imports = options.imports || {};

    if (!wasmInstance) {
      if (typeof WebAssembly === "undefined") {
        throw new Error("WebAssembly is not supported in this environment");
      }
      if (options.module) {
        wasmInstance = await WebAssembly.instantiate(options.module, imports);
      } else if (options.bytes) {
        const res = await WebAssembly.instantiate(options.bytes, imports);
        wasmInstance = res.instance || res;
      } else if (options.url && typeof fetch === "function") {
        const resp = await fetch(options.url);
        if (!resp.ok) {
          throw new Error(
            `Failed to fetch WASM DSP module: HTTP ${resp.status}`,
          );
        }
        const bytes = await resp.arrayBuffer();
        const res = await WebAssembly.instantiate(bytes, imports);
        wasmInstance = res.instance || res;
      } else {
        throw new Error(
          "No WASM instance, module, bytes, or url supplied to loadWasmDspBackend",
        );
      }
    }

    const opMap =
      typeof options.adapter === "function"
        ? options.adapter(wasmInstance)
        : options.ops && typeof options.ops === "object"
          ? options.ops
          : {};

    /** @type {string[]} */
    const registeredOps = [];
    for (const [opName, handler] of Object.entries(opMap || {})) {
      if (typeof handler === "function") {
        registerDspBackend(opName, handler);
        registeredOps.push(opName);
      }
    }

    return {
      ok: true,
      registeredOps,
      unload() {
        for (const op of registeredOps) {
          unregisterDspBackend(op);
        }
      },
    };
  } catch (err) {
    return {
      ok: false,
      fallback: "js",
      error: err instanceof Error ? err.message : String(err),
      registeredOps: [],
      unload() {},
    };
  }
}
