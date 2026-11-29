/**
 * Validate and normalize channel buffers into Float32Array instances.
 * @param {Float32Array[] | ArrayLike<number>[]} channels
 * @returns {Float32Array[]}
 */
export function normalizeChannels(channels) {
  if (!Array.isArray(channels) || channels.length === 0) {
    throw new Error("channels must be a non-empty array of Float32Array");
  }
  return channels.map((ch) =>
    ch instanceof Float32Array ? ch : new Float32Array(ch || 0),
  );
}
