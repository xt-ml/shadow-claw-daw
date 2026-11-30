import test from "node:test";
import assert from "node:assert/strict";
import { loadWasmDspBackend } from "./load-wasm-dsp-backend.js";

test("loadWasmDspBackend covers instance/ops/unload, module, bytes, fetch ok/error, missing WebAssembly, missing inputs", async () => {
  // 1) options.ops + unload()
  const resOps = await loadWasmDspBackend({
    instance: { exports: {} },
    ops: {
      custom_test_op: (chs) => ({ channels: chs, meta: { ok: true } }),
      ignored_non_fn: 123,
    },
  });
  assert.equal(resOps.ok, true);
  assert.deepEqual(resOps.registeredOps, ["custom_test_op"]);
  resOps.unload();

  // 2) No instance/module/bytes/url -> error + fallback unload()
  const resNone = await loadWasmDspBackend({});
  assert.equal(resNone.ok, false);
  resNone.unload();

  // 3) Valid minimal WASM module bytes: \0asm\x01\x00\x00\x00
  const minimalWasm = new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
  ]);
  const compiled = await WebAssembly.compile(minimalWasm);
  const resMod = await loadWasmDspBackend({ module: compiled });
  assert.equal(resMod.ok, true);
  resMod.unload();

  const resBytes = await loadWasmDspBackend({ bytes: minimalWasm });
  assert.equal(resBytes.ok, true);
  resBytes.unload();

  // 4) fetch ok & fetch !ok
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (url === "https://example.test/ok.wasm") {
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => minimalWasm.buffer,
        };
      }
      return { ok: false, status: 404 };
    };
    const resFetchOk = await loadWasmDspBackend({
      url: "https://example.test/ok.wasm",
    });
    assert.equal(resFetchOk.ok, true);
    resFetchOk.unload();

    const resFetchErr = await loadWasmDspBackend({
      url: "https://example.test/missing.wasm",
    });
    assert.equal(resFetchErr.ok, false);
    assert.match(resFetchErr.error, /HTTP 404/);
  } finally {
    globalThis.fetch = origFetch;
  }

  // 5) WebAssembly undefined
  const origWasm = globalThis.WebAssembly;
  try {
    globalThis.WebAssembly = undefined;
    const resNoWasm = await loadWasmDspBackend({ bytes: minimalWasm });
    assert.equal(resNoWasm.ok, false);
    assert.match(resNoWasm.error, /not supported/);
  } finally {
    globalThis.WebAssembly = origWasm;
  }
});
