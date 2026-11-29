/**
 * Normalize input channel arrays to an array of Float32Array buffers.
 * @param {Float32Array[] | ArrayLike<number>[] | null | undefined} channels
 * @returns {Float32Array[]}
 */
export function normalizeChannels(channels) {
  if (!Array.isArray(channels) || channels.length === 0) {
    return [new Float32Array(0)];
  }
  return channels.map((ch) =>
    ch instanceof Float32Array ? ch : new Float32Array(ch || 0),
  );
}
