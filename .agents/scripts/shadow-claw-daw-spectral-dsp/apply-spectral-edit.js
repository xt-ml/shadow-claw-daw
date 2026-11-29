import { createWindow } from "./create-window.js";
import { fft } from "./fft.js";
import { ifft } from "./ifft.js";
import { nextPowerOfTwo } from "./next-power-of-two.js";

/**
 * Apply Audacity spectral selection edit (delete, attenuate, amplify, or isolate)
 * over [lowFreq, highFreq] in STFT domain.
 *
 * @param {Float32Array[]} channels
 * @param {{ lowFreq?: number, highFreq?: number, mode?: "delete"|"attenuate"|"amplify"|"isolate", gainDb?: number, fftSize?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function applySpectralEdit(channels, options = {}) {
  const chs =
    Array.isArray(channels) && channels.length > 0
      ? channels
      : [new Float32Array(0)];
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const fftSize = nextPowerOfTwo(
    Math.max(256, Math.min(8192, Number(options.fftSize ?? 2048))),
  );
  const hop = fftSize >> 2;
  const win = createWindow(fftSize, "hann");
  const mode = String(options.mode || "delete").toLowerCase();
  const f1 = Math.max(0, Number(options.lowFreq ?? 0));
  const f2 = Math.min(
    sampleRate / 2,
    Number(options.highFreq ?? sampleRate / 2),
  );
  const lowFreq = Math.min(f1, f2);
  const highFreq = Math.max(f1, f2);

  let bandGain = 0;
  let outsideGain = 1;
  if (mode === "attenuate") {
    bandGain = Math.pow(10, -Math.abs(Number(options.gainDb ?? 18)) / 20);
  } else if (mode === "amplify") {
    bandGain = Math.pow(10, Number(options.gainDb ?? 6) / 20);
  } else if (mode === "isolate") {
    bandGain = 1;
    outsideGain = 0;
  }

  let avgCola = 0;
  for (let shift = 0; shift < fftSize; shift += hop) {
    avgCola += win[shift] * win[shift];
  }
  avgCola = avgCola || 1.5;

  const numBins = (fftSize >> 1) + 1;
  const binGains = new Float32Array(numBins);
  for (let k = 0; k < numBins; k++) {
    const freq = (k * sampleRate) / fftSize;
    binGains[k] = freq >= lowFreq && freq <= highFreq ? bandGain : outsideGain;
  }

  const out = chs.map((ch) => {
    const len = ch.length;
    if (len === 0) return new Float32Array(0);
    const halfPad = fftSize >> 1;
    const paddedLen = Math.max(fftSize, len + fftSize);
    const padded = new Float32Array(paddedLen);
    padded.set(ch, halfPad);

    const accum = new Float32Array(paddedLen);
    const frameBuf = new Float32Array(fftSize);
    for (let start = 0; start + fftSize <= paddedLen; start += hop) {
      for (let i = 0; i < fftSize; i++) {
        frameBuf[i] = padded[start + i] * win[i];
      }
      const { real, imag } = fft(frameBuf);
      for (let k = 0; k < numBins; k++) {
        const g = binGains[k];
        real[k] *= g;
        imag[k] *= g;
        if (k > 0 && k < fftSize >> 1) {
          const mirror = fftSize - k;
          real[mirror] *= g;
          imag[mirror] *= g;
        }
      }
      const synth = ifft(real, imag);
      for (let i = 0; i < fftSize; i++) {
        accum[start + i] += (synth[i] * win[i]) / avgCola;
      }
    }

    const dst = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      dst[i] = Math.max(-1, Math.min(1, accum[i + halfPad]));
    }
    return dst;
  });

  return {
    channels: out,
    meta: { mode, lowFreq, highFreq, fftSize },
  };
}
