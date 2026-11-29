import { nextPowerOfTwo } from "./next-power-of-two.js";

/**
 * Forward radix-2 Cooley-Tukey complex FFT (returns newly allocated Float32Arrays).
 * @param {Float32Array|number[]} realIn
 * @param {Float32Array|number[]|null} [imagIn=null]
 * @returns {{ real: Float32Array, imag: Float32Array, size: number }}
 */
export function fft(realIn, imagIn = null) {
  const n = nextPowerOfTwo(realIn?.length || 2);
  const real = new Float32Array(n);
  const imag = new Float32Array(n);

  const copyLen = Math.min(n, realIn?.length || 0);
  for (let i = 0; i < copyLen; i++) real[i] = realIn[i];
  if (imagIn) {
    const imagLen = Math.min(n, imagIn.length);
    for (let i = 0; i < imagLen; i++) imag[i] = imagIn[i];
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i];
      const ti = imag[i];
      real[i] = real[j];
      imag[i] = imag[j];
      real[j] = tr;
      imag[j] = ti;
    }
    let bit = n >> 1;
    while (bit > 0 && (j & bit) !== 0) {
      j ^= bit;
      bit >>= 1;
    }
    j |= bit;
  }

  // Butterfly stages
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);
    for (let start = 0; start < n; start += len) {
      let wR = 1.0;
      let wI = 0.0;
      for (let k = 0; k < half; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + half;
        const oddR = real[oddIdx] * wR - imag[oddIdx] * wI;
        const oddI = real[oddIdx] * wI + imag[oddIdx] * wR;

        real[oddIdx] = real[evenIdx] - oddR;
        imag[oddIdx] = imag[evenIdx] - oddI;
        real[evenIdx] += oddR;
        imag[evenIdx] += oddI;

        const nextWR = wR * wStepR - wI * wStepI;
        wI = wR * wStepI + wI * wStepR;
        wR = nextWR;
      }
    }
  }

  return { real, imag, size: n };
}
