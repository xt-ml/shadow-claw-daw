import { SPECTROGRAM_SCALES } from "./spectrogram-scales.js";
import { createWindow } from "./create-window.js";
import { fft } from "./fft.js";
import { nextPowerOfTwo } from "./next-power-of-two.js";

function hzToMel(hz) {
  return 2595 * Math.log10(1 + Math.max(0, hz) / 700);
}
function melToHz(mel) {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}
/**
 * Compute spectrogram matrix (column-major Float32Array in normalized [0..1]).
 *
 * @param {Float32Array} samples
 * @param {{ fftSize?: number, hopSize?: number, scale?: "linear"|"logarithmic"|"mel", rows?: number, minFreq?: number, maxFreq?: number, rangeDb?: number, sampleRate?: number }} [options]
 * @returns {{ columns: number, rows: number, data: Float32Array, minFreq: number, maxFreq: number, scale: string, fftSize: number, sampleRate: number }}
 */
export function computeSpectrogram(samples, options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const fftSize = nextPowerOfTwo(
    Math.max(128, Math.min(4096, Number(options.fftSize ?? 512))),
  );
  const hopSize = Math.max(32, Math.round(options.hopSize ?? fftSize >> 2));
  const rows = Math.max(8, Math.min(128, Math.round(options.rows ?? 32)));
  const scale =
    options.scale && SPECTROGRAM_SCALES.includes(options.scale)
      ? options.scale
      : "linear";
  const minFreq = Math.max(20, Number(options.minFreq ?? 20));
  const maxFreq = Math.min(
    sampleRate / 2,
    Number(options.maxFreq ?? sampleRate / 2),
  );
  const rangeDb = Math.max(20, Number(options.rangeDb ?? 80));

  if (!samples || samples.length === 0) {
    return {
      columns: 1,
      rows,
      data: new Float32Array(rows),
      minFreq,
      maxFreq,
      scale,
      fftSize,
      sampleRate,
    };
  }

  const padded =
    samples.length < fftSize
      ? (() => {
          const b = new Float32Array(fftSize);
          b.set(samples);
          return b;
        })()
      : samples;

  const win = createWindow(fftSize, "hann");
  let winSum = 0;
  for (let i = 0; i < fftSize; i++) winSum += win[i];
  const normScale = winSum > 0 ? 4.0 / (winSum * winSum) : 1.0;

  /** @type {number[]} */
  const frameStarts = [];
  for (let s = 0; s + fftSize <= padded.length; s += hopSize) {
    frameStarts.push(s);
  }
  const columns = Math.max(1, frameStarts.length);
  const data = new Float32Array(columns * rows);
  const half = fftSize >> 1;

  // Precompute FFT bin mapping for each row (0 = low freq, rows-1 = high freq)
  const rowRanges = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const f0Frac = r / rows;
    const f1Frac = (r + 1) / rows;
    let fLo;
    let fHi;
    if (scale === "logarithmic") {
      const logMin = Math.log(minFreq);
      const logMax = Math.log(Math.max(minFreq + 1, maxFreq));
      fLo = Math.exp(logMin + f0Frac * (logMax - logMin));
      fHi = Math.exp(logMin + f1Frac * (logMax - logMin));
    } else if (scale === "mel") {
      const mMin = hzToMel(minFreq);
      const mMax = hzToMel(maxFreq);
      fLo = melToHz(mMin + f0Frac * (mMax - mMin));
      fHi = melToHz(mMin + f1Frac * (mMax - mMin));
    } else {
      fLo = minFreq + f0Frac * (maxFreq - minFreq);
      fHi = minFreq + f1Frac * (maxFreq - minFreq);
    }
    const bLo = Math.max(
      1,
      Math.min(half - 1, Math.floor((fLo * fftSize) / sampleRate)),
    );
    const bHi = Math.max(
      bLo,
      Math.min(half - 1, Math.ceil((fHi * fftSize) / sampleRate)),
    );
    rowRanges[r] = [bLo, bHi];
  }

  const frameBuf = new Float32Array(fftSize);
  for (let c = 0; c < columns; c++) {
    const start = frameStarts[c];
    for (let i = 0; i < fftSize; i++) {
      frameBuf[i] = padded[start + i] * win[i];
    }
    const { real, imag } = fft(frameBuf);
    for (let r = 0; r < rows; r++) {
      const [bLo, bHi] = rowRanges[r];
      let maxPow = 0;
      for (let b = bLo; b <= bHi; b++) {
        const p = (real[b] * real[b] + imag[b] * imag[b]) * normScale;
        if (p > maxPow) maxPow = p;
      }
      const db = 10 * Math.log10(Math.max(1e-12, maxPow));
      const norm = Math.max(0, Math.min(1, (db + rangeDb) / rangeDb));
      data[c * rows + r] = norm;
    }
  }

  return {
    columns,
    rows,
    data,
    minFreq,
    maxFreq,
    scale,
    fftSize,
    sampleRate,
  };
}
