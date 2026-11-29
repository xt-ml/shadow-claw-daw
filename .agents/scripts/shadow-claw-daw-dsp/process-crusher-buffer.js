/**
 * Bitcrusher & sample-rate reducer kernel.
 * Ported from openDAW packages/lib/dsp/src/crusher.ts.
 *
 * @param {Float32Array} input - Input audio buffer.
 * @param {number} bits - Target bit depth (2 to 16).
 * @param {number} downsample - Downsampling ratio (1 = no downsampling, 2, 4, 8...).
 * @returns {Float32Array} Crushed audio buffer.
 */
export function processCrusherBuffer(input, bits = 8, downsample = 1) {
  const len = input.length;
  const output = new Float32Array(len);
  const step = Math.pow(0.5, bits - 1);
  const ds = Math.max(1, Math.round(downsample));

  let heldSample = 0;
  for (let i = 0; i < len; i++) {
    if (i % ds === 0) {
      const sample = Math.max(-1, Math.min(1, input[i]));
      // Quantize to step
      heldSample = step * Math.round(sample / step);
    }
    output[i] = heldSample;
  }
  return output;
}
