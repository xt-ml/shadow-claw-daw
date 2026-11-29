import { fft } from "./fft.js";
import { nextPowerOfTwo } from "./next-power-of-two.js";

/**
 * Inverse FFT returning real-part Float32Array scaled by 1/N.
 * @param {Float32Array} realIn
 * @param {Float32Array} imagIn
 * @returns {Float32Array}
 */
export function ifft(realIn, imagIn) {
  const n = nextPowerOfTwo(realIn?.length || 2);
  const conjImag = new Float32Array(n);
  const imagLen = Math.min(n, imagIn?.length || 0);
  for (let i = 0; i < imagLen; i++) conjImag[i] = -imagIn[i];

  const { real } = fft(realIn, conjImag);
  const scale = 1.0 / n;
  for (let i = 0; i < n; i++) {
    real[i] *= scale;
  }
  return real;
}
