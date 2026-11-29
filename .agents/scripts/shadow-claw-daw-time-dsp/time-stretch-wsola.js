import { clamp } from "./clamp.js";
import { normalizeChannels } from "./normalize-channels.js";

/**
 * Waveform Similarity Overlap-Add (WSOLA) time-stretcher preserving pitch.
 * Accepts either `tempoMultiplier` (> 1 speeds up / shortens duration) or
 * explicit `ratio` (outputLength / inputLength).
 *
 * @param {Float32Array[]} channels
 * @param {{ tempoMultiplier?: number | null, ratio?: number | null, windowMs?: number, searchMs?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function timeStretchWsola(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const inLen = chs[0].length;
  const fs = Math.max(8000, Number(options.sampleRate ?? 44100));

  let stretchRatio = 1.0;
  if (
    options.ratio !== null &&
    options.ratio !== undefined &&
    Number.isFinite(Number(options.ratio))
  ) {
    stretchRatio = clamp(Number(options.ratio), 0.25, 4.0);
  } else if (
    options.tempoMultiplier !== null &&
    options.tempoMultiplier !== undefined &&
    Number.isFinite(Number(options.tempoMultiplier))
  ) {
    const tempo = clamp(Number(options.tempoMultiplier), 0.25, 4.0);
    stretchRatio = clamp(1 / tempo, 0.25, 4.0);
  }

  if (inLen < 64 || Math.abs(stretchRatio - 1.0) < 1e-4) {
    return {
      channels: chs.map((c) => new Float32Array(c)),
      meta: {
        tempoMultiplier: 1 / stretchRatio,
        stretchRatio,
        inputFrames: inLen,
        outputFrames: inLen,
      },
    };
  }

  const windowMs = Math.max(10, Math.min(120, Number(options.windowMs ?? 40)));
  const searchMs = Math.max(2, Math.min(40, Number(options.searchMs ?? 15)));
  let winLen = Math.min(
    inLen,
    Math.max(64, 2 * Math.round(((windowMs / 1000) * fs) / 2)),
  );
  if (winLen % 2 === 1) winLen = Math.max(4, winLen - 1);
  const hopOut = winLen >> 1;
  const hopIn = hopOut / stretchRatio;
  const searchRadius = Math.max(
    1,
    Math.min(hopOut, Math.round((searchMs / 1000) * fs)),
  );
  const outLen = Math.max(1, Math.round(inLen * stretchRatio));
  const maxStart = Math.max(0, inLen - winLen);

  // Periodic Hann window so overlapping 50%-hop halves sum identically to 1.0
  const hann = new Float32Array(winLen);
  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / winLen));
  }

  // Mono downmix reference keeps multi-channel WSOLA phase-locked
  const ref = new Float32Array(inLen);
  const chScale = 1 / chs.length;
  for (let c = 0; c < chs.length; c++) {
    const src = chs[c];
    for (let i = 0; i < inLen; i++) {
      ref[i] += src[i] * chScale;
    }
  }

  const out = chs.map(() => new Float32Array(outLen));
  const norm = new Float32Array(outLen);

  let prevIn = 0;
  let frameIdx = 0;
  for (let outPos = 0; outPos < outLen; outPos += hopOut) {
    const nomIn = clamp(Math.round(frameIdx * hopIn), 0, maxStart);
    let bestIn = nomIn;

    if (frameIdx > 0) {
      const natPos = prevIn + hopOut;
      if (natPos + hopOut <= inLen && maxStart > 0) {
        let bestScore = -Infinity;
        // Compute energy of template slice ref[natPos .. natPos + hopOut)
        let energyT = 0;
        for (let j = 0; j < hopOut; j++) {
          const tv = ref[natPos + j];
          energyT += tv * tv;
        }
        const deltaMin = Math.max(-searchRadius, -nomIn);
        const deltaMax = Math.min(searchRadius, maxStart - nomIn);
        for (let delta = deltaMin; delta <= deltaMax; delta++) {
          const cand = nomIn + delta;
          let dot = 0;
          let energyC = 0;
          for (let j = 0; j < hopOut; j++) {
            const cv = ref[cand + j];
            const tv = ref[natPos + j];
            dot += cv * tv;
            energyC += cv * cv;
          }
          const score = dot / Math.sqrt(energyT * energyC + 1e-12);
          if (score > bestScore) {
            bestScore = score;
            bestIn = cand;
          }
        }
      }
    }

    const writeCount = Math.min(winLen, outLen - outPos, inLen - bestIn);
    for (let i = 0; i < writeCount; i++) {
      const w = frameIdx === 0 && i < hopOut ? 1.0 : hann[i];
      norm[outPos + i] += w;
    }
    for (let c = 0; c < chs.length; c++) {
      const src = chs[c];
      const dst = out[c];
      for (let i = 0; i < writeCount; i++) {
        const w = frameIdx === 0 && i < hopOut ? 1.0 : hann[i];
        dst[outPos + i] += src[bestIn + i] * w;
      }
    }

    prevIn = bestIn;
    frameIdx++;
  }

  for (let c = 0; c < chs.length; c++) {
    const dst = out[c];
    for (let i = 0; i < outLen; i++) {
      const n = norm[i];
      if (n > 1e-6) {
        dst[i] = clamp(dst[i] / n, -1, 1);
      }
    }
  }

  return {
    channels: out,
    meta: {
      tempoMultiplier: Number((1 / stretchRatio).toFixed(4)),
      stretchRatio: Number(stretchRatio.toFixed(4)),
      inputFrames: inLen,
      outputFrames: outLen,
    },
  };
}
