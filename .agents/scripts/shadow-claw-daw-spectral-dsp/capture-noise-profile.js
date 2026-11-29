import { createWindow } from "./create-window.js";
import { fft } from "./fft.js";
import { nextPowerOfTwo } from "./next-power-of-two.js";

/**
 * Step 1 of Audacity Noise Reduction: capture per-bin noise power spectrum profile.
 *
 * @param {Float32Array[]} channels
 * @param {{ fftSize?: number, sampleRate?: number }} [options]
 * @returns {{ fftSize: number, sampleRate: number, bins: Float32Array, frameCount: number }}
 */
export function captureNoiseProfile(channels, options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const fftSize = nextPowerOfTwo(
    Math.max(256, Math.min(8192, Number(options.fftSize ?? 2048))),
  );
  const numBins = (fftSize >> 1) + 1;
  const win = createWindow(fftSize, "hann");
  const hop = fftSize >> 2; // 75% overlap (Audacity default)

  const mono =
    Array.isArray(channels) && channels.length > 0
      ? channels[0]
      : new Float32Array(0);
  const bins = new Float32Array(numBins);
  if (mono.length === 0) {
    return { fftSize, sampleRate, bins, frameCount: 0 };
  }

  const padded =
    mono.length < fftSize
      ? (() => {
          const b = new Float32Array(fftSize);
          b.set(mono);
          return b;
        })()
      : mono;

  const meanPower = new Float64Array(numBins);
  const frameBuf = new Float32Array(fftSize);
  let frameCount = 0;

  for (let start = 0; start + fftSize <= padded.length; start += hop) {
    for (let i = 0; i < fftSize; i++) {
      frameBuf[i] = padded[start + i] * win[i];
    }
    const { real, imag } = fft(frameBuf);
    for (let k = 0; k < numBins; k++) {
      const p = real[k] * real[k] + imag[k] * imag[k];
      meanPower[k] += p;
    }
    frameCount++;
  }

  if (frameCount > 0) {
    for (let k = 0; k < numBins; k++) {
      bins[k] = meanPower[k] / frameCount;
    }
  }

  return { fftSize, sampleRate, bins, frameCount };
}
