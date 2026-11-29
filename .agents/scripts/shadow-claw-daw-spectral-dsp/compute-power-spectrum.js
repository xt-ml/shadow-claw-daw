import { WINDOW_FUNCTIONS } from "./window-functions.js";
import { createWindow } from "./create-window.js";
import { fft } from "./fft.js";
import { freqToNoteName } from "./freq-to-note-name.js";
import { nextPowerOfTwo } from "./next-power-of-two.js";

/**
 * Compute averaged calibrated power spectrum in dBFS.
 * Ported from Audacity SpectrumAnalyst.
 *
 * @param {Float32Array|number[]} samples
 * @param {{ fftSize?: number, windowType?: string, sampleRate?: number }} [options]
 * @returns {{ frequencies: Float32Array, magnitudesDb: Float32Array, peakFreq: number, peakDb: number, peakNote: string, fftSize: number, sampleRate: number, windowType: string }}
 */
export function computePowerSpectrum(samples, options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const fftSize = nextPowerOfTwo(
    Math.max(64, Math.min(16384, Number(options.fftSize ?? 2048))),
  );
  const windowType =
    options.windowType && WINDOW_FUNCTIONS.includes(options.windowType)
      ? options.windowType
      : "hann";

  const half = fftSize >> 1;
  const frequencies = new Float32Array(half);
  const magnitudesDb = new Float32Array(half);
  for (let i = 0; i < half; i++) {
    frequencies[i] = (i * sampleRate) / fftSize;
  }

  if (!samples || samples.length === 0) {
    magnitudesDb.fill(-120);
    return {
      frequencies,
      magnitudesDb,
      peakFreq: 0,
      peakDb: -120,
      peakNote: "--",
      fftSize,
      sampleRate,
      windowType,
    };
  }

  const win = createWindow(fftSize, windowType);
  let winSum = 0;
  for (let i = 0; i < fftSize; i++) winSum += win[i];
  const normScale = winSum > 0 ? 4.0 / (winSum * winSum) : 1.0;

  const accum = new Float64Array(half);
  const hop = Math.max(1, fftSize >> 1);
  let frames = 0;

  const padded =
    samples.length < fftSize
      ? (() => {
          const buf = new Float32Array(fftSize);
          buf.set(samples);
          return buf;
        })()
      : samples;

  const frameBuf = new Float32Array(fftSize);
  for (let start = 0; start + fftSize <= padded.length; start += hop) {
    for (let i = 0; i < fftSize; i++) {
      frameBuf[i] = padded[start + i] * win[i];
    }
    const { real, imag } = fft(frameBuf);
    for (let k = 0; k < half; k++) {
      accum[k] += (real[k] * real[k] + imag[k] * imag[k]) * normScale;
    }
    frames++;
  }

  let peakIdx = 1;
  let peakDb = -Infinity;
  for (let k = 0; k < half; k++) {
    const power = frames > 0 ? accum[k] / frames : 0;
    const db = Math.max(-120, 10 * Math.log10(Math.max(1e-12, power)));
    magnitudesDb[k] = db;
    if (k >= 1 && db > peakDb) {
      peakDb = db;
      peakIdx = k;
    }
  }

  const peakFreq = frequencies[peakIdx] || 0;
  return {
    frequencies,
    magnitudesDb,
    peakFreq,
    peakDb: Number.isFinite(peakDb) ? peakDb : -120,
    peakNote: freqToNoteName(peakFreq),
    fftSize,
    sampleRate,
    windowType,
  };
}
