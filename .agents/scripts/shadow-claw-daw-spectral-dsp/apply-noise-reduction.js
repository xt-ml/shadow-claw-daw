import { createWindow } from "./create-window.js";
import { fft } from "./fft.js";
import { ifft } from "./ifft.js";

/**
 * Step 2 of Audacity Noise Reduction: STFT spectral gating with sensitivity,
 * reduction dB, frequency smoothing, and time attack/release smoothing.
 *
 * @param {Float32Array[]} channels
 * @param {{ fftSize: number, bins: Float32Array }} noiseProfile
 * @param {{ reductionDb?: number, sensitivity?: number, freqSmoothingBands?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function applyNoiseReduction(channels, noiseProfile, options = {}) {
  if (!noiseProfile || !noiseProfile.bins) {
    throw new Error(
      "Noise profile is required. Capture a noise profile first using noise_profile.",
    );
  }
  const chs =
    Array.isArray(channels) && channels.length > 0
      ? channels
      : [new Float32Array(0)];
  const fftSize = noiseProfile.fftSize || 2048;
  const numBins = (fftSize >> 1) + 1;
  const hop = fftSize >> 2;
  const win = createWindow(fftSize, "hann");

  const reductionDb = Math.max(
    0,
    Math.min(48, Number(options.reductionDb ?? 12)),
  );
  const sensitivity = Math.max(
    0,
    Math.min(24, Number(options.sensitivity ?? 6)),
  );
  const freqSmooth = Math.max(
    0,
    Math.min(12, Math.round(options.freqSmoothingBands ?? 3)),
  );

  const noiseFloorGain = Math.pow(10, -reductionDb / 20);
  const sensLinear = Math.pow(10, sensitivity / 10);
  const attackCoeff = 0.65;
  const releaseCoeff = 0.85;

  // COLA normalization factor for Hann analysis + Hann synthesis at 75% overlap
  const colaNorm = new Float32Array(fftSize);
  for (let shift = 0; shift < fftSize; shift += hop) {
    for (let i = 0; i < fftSize; i++) {
      const idx = (i + shift) % fftSize;
      colaNorm[i] += win[idx] * win[idx];
    }
  }
  const avgCola = colaNorm[0] || 1.5;

  const out = chs.map((ch) => {
    const len = ch.length;
    if (len === 0) return new Float32Array(0);

    const paddedLen = Math.max(fftSize, len + fftSize);
    const padded = new Float32Array(paddedLen);
    const halfPad = fftSize >> 1;
    padded.set(ch, halfPad);

    const accum = new Float32Array(paddedLen);
    const frameBuf = new Float32Array(fftSize);
    const prevGains = new Float32Array(numBins).fill(noiseFloorGain);
    const rawGains = new Float32Array(numBins);
    const smoothGains = new Float32Array(numBins);

    for (let start = 0; start + fftSize <= paddedLen; start += hop) {
      for (let i = 0; i < fftSize; i++) {
        frameBuf[i] = padded[start + i] * win[i];
      }
      const { real, imag } = fft(frameBuf);

      for (let k = 0; k < numBins; k++) {
        const power = real[k] * real[k] + imag[k] * imag[k];
        const thresh = (noiseProfile.bins[k] || 0) * sensLinear;
        let targetGain = noiseFloorGain;
        if (thresh <= 1e-18 || power > thresh) {
          targetGain = 1.0;
        } else if (power > thresh * 0.25) {
          const ratio = (power - thresh * 0.25) / (thresh * 0.75);
          targetGain = noiseFloorGain + (1.0 - noiseFloorGain) * ratio;
        }
        // Time smoothing
        const coeff = targetGain > prevGains[k] ? attackCoeff : releaseCoeff;
        const smoothedT = prevGains[k] * coeff + targetGain * (1 - coeff);
        prevGains[k] = smoothedT;
        rawGains[k] = smoothedT;
      }

      // Frequency smoothing across neighboring bins
      if (freqSmooth > 0) {
        for (let k = 0; k < numBins; k++) {
          let sum = 0;
          let cnt = 0;
          const lo = Math.max(0, k - freqSmooth);
          const hi = Math.min(numBins - 1, k + freqSmooth);
          for (let b = lo; b <= hi; b++) {
            sum += rawGains[b];
            cnt++;
          }
          smoothGains[k] = sum / cnt;
        }
      } else {
        smoothGains.set(rawGains);
      }

      // Apply symmetric spectral gains to positive and negative frequency bins
      for (let k = 0; k < numBins; k++) {
        const g = smoothGains[k];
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
    meta: { reductionDb, sensitivity, freqSmoothingBands: freqSmooth, fftSize },
  };
}
