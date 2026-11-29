/**
 * Encodes a Uint8Array into a URL-safe Base64URL string (RFC 4648 §5).
 * Omits padding (`=`) to keep query strings minimal.
 *
 * @param {Uint8Array} bytes
 * @returns {string} Base64URL string
 */
export function bytesToBase64Url(bytes) {
  if (typeof bytes.toBase64 === "function") {
    return bytes.toBase64({ alphabet: "base64url", omitPadding: true });
  }

  let binary = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");

  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
