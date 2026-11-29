/**
 * Create an analysis/synthesis window of length `size`.
 * @param {number} size
 * @param {string} [type="hann"]
 * @returns {Float32Array}
 */
export function createWindow(size, type = "hann") {
  const n = Math.max(2, Math.round(size));
  const win = new Float32Array(n);
  const t = String(type || "hann");
  const denom = n;

  for (let i = 0; i < n; i++) {
    const x = i / denom;
    if (t === "rectangular") {
      win[i] = 1.0;
    } else if (t === "bartlett") {
      win[i] = 1.0 - Math.abs((2 * i) / denom - 1.0);
    } else if (t === "hamming") {
      win[i] = 0.54 - 0.46 * Math.cos(2 * Math.PI * x);
    } else if (t === "blackman") {
      win[i] =
        0.42 -
        0.5 * Math.cos(2 * Math.PI * x) +
        0.08 * Math.cos(4 * Math.PI * x);
    } else if (t === "blackmanHarris") {
      win[i] =
        0.35875 -
        0.48829 * Math.cos(2 * Math.PI * x) +
        0.14128 * Math.cos(4 * Math.PI * x) -
        0.01168 * Math.cos(6 * Math.PI * x);
    } else {
      // Periodic Hann (matches Audacity STFT & COLA)
      win[i] = 0.5 * (1.0 - Math.cos(2 * Math.PI * x));
    }
  }
  return win;
}
