import { base64UrlToBytes } from "./base64-url-to-bytes.js";

/**
 * Decompresses a URL-safe Base64URL string back to a UTF-8 string.
 *
 * @param {string} b64url
 * @param {'deflate-raw' | 'gzip' | 'deflate'} [format='deflate-raw']
 * @returns {Promise<string>}
 */
export async function decompressFromBase64Url(b64url, format = "deflate-raw") {
  if (!b64url || typeof b64url !== "string") {
    return "";
  }

  const bytes = base64UrlToBytes(b64url);
  const stream = new Blob([/** @type {BlobPart} */ (bytes)])
    .stream()
    .pipeThrough(new DecompressionStream(format));

  return await new Response(stream).text();
}
