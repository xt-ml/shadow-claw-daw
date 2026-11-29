/**
 * Computes audible audio length in sample frames, preserving at least minLength
 * and trimming silence tails that fall below the given threshold (default -72dBFS).
 * Ported concept from openDAW AudioBounce.ts.
 * @param {Float32Array[]} frames - Array of channel Float32Arrays
 * @param {number} minLength - Minimum frame count (e.g. musical length)
 * @param {number} length - Total rendered frame count including tail
 * @param {number} [threshold=0.00025118864] - Amplitude silence threshold (-72 dBFS)
 * @returns {number}
 */
export function audibleLength(
  frames,
  minLength,
  length,
  threshold = 0.00025118864,
) {
  for (let index = length - 1; index >= minLength; index--) {
    for (let c = 0; c < frames.length; c++) {
      if (Math.abs(frames[c][index]) > threshold) {
        return index + 1;
      }
    }
  }
  return minLength;
}
