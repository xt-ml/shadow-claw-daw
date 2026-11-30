import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { base64UrlToBytes } from "./base64-url-to-bytes.js";
import { bytesToBase64Url } from "./bytes-to-base64-url.js";
import { compressToBase64Url } from "./compress-to-base64-url.js";
import { decompressFromBase64Url } from "./decompress-from-base64-url.js";
import { validateBase64UrlLength } from "./validate-base64-url-length.js";

describe("shadow-claw-daw-compress", () => {
  it("covers compress fallback paths (base64UrlToBytes, bytesToBase64Url, validateBase64UrlLength, compress/decompress)", async () => {
    const sample = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255]);
    const b64 = bytesToBase64Url(sample);
    assert.deepEqual(base64UrlToBytes(b64), sample);

    // Fallback without Uint8Array.fromBase64 / toBase64 (uses atob/btoa)
    const origFromB64 = Uint8Array.fromBase64;
    const origToB64 = Uint8Array.prototype.toBase64;
    const origAtob = globalThis.atob;
    const origBtoa = globalThis.btoa;
    try {
      Uint8Array.fromBase64 = undefined;
      Uint8Array.prototype.toBase64 = undefined;
      const b64A = bytesToBase64Url(sample);
      assert.deepEqual(base64UrlToBytes(b64A), sample);

      // Fallback without atob/btoa (uses Buffer)
      globalThis.atob = undefined;
      globalThis.btoa = undefined;
      const b64B = bytesToBase64Url(sample);
      assert.deepEqual(base64UrlToBytes(b64B), sample);
    } finally {
      Uint8Array.fromBase64 = origFromB64;
      Uint8Array.prototype.toBase64 = origToB64;
      globalThis.atob = origAtob;
      globalThis.btoa = origBtoa;
    }

    assert.equal(validateBase64UrlLength("").valid, false);
    assert.equal(validateBase64UrlLength("bad!@#").valid, false);
    assert.equal(
      validateBase64UrlLength("abcd", { maxLength: 2 }).valid,
      false,
    );
    assert.equal(validateBase64UrlLength("abcd").valid, true);

    const compressed = await compressToBase64Url(
      JSON.stringify({ hello: "world" }),
    );
    const decompressed = await decompressFromBase64Url(compressed);
    assert.deepEqual(JSON.parse(decompressed), { hello: "world" });
    await assert.rejects(() => compressToBase64Url(null));
    await assert.rejects(() => decompressFromBase64Url("AAAA"));
    assert.equal(await decompressFromBase64Url(""), "");
  });
});
