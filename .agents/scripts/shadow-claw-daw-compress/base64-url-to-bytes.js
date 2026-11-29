/**
 * Decodes a Base64URL (or standard Base64) string back into a Uint8Array.
 *
 * @param {string} b64url
 * @returns {Uint8Array}
 */
export function base64UrlToBytes(b64url) {
  const cleaned = b64url.trim();

  if (typeof Uint8Array.fromBase64 === "function") {
    return Uint8Array.fromBase64(cleaned, { alphabet: "base64url" });
  }

  let b64 = cleaned.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) {
    b64 += "=";
  }

  if (typeof atob === "function") {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  return new Uint8Array(Buffer.from(b64, "base64"));
}
