import { bytesToBase64Url } from "./bytes-to-base64-url.js";

/**
 * Compresses a UTF-8 string to a URL-safe Base64URL string.
 *
 * Default format is 'deflate-raw' (RFC 1951) for the smallest URL footprint.
 *
 * @param {string} text
 * @param {'deflate-raw' | 'gzip' | 'deflate'} [format='deflate-raw']
 * @returns {Promise<string>}
 */
export async function compressToBase64Url(text, format = "deflate-raw") {
  if (typeof text !== "string") {
    throw new TypeError("Expected a string to compress");
  }

  const stream = new Blob([new TextEncoder().encode(text)])
    .stream()
    .pipeThrough(new CompressionStream(format));

  const buffer = await new Response(stream).arrayBuffer();
  return bytesToBase64Url(new Uint8Array(buffer));
}
