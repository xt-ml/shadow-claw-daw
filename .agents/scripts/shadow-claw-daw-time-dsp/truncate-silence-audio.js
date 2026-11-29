import { clamp } from "./clamp.js";
import { normalizeChannels } from "./normalize-channels.js";

/**
 * Ported from Audacity `TruncSilenceBase.cpp`: detect contiguous silent regions
 * below `thresholdDb` of at least `minDurationSec`, and either truncate to
 * `truncateToSec` or compress to `compressPercent` with boundary crossfades.
 *
 * @param {Float32Array[]} channels
 * @param {{ thresholdDb?: number, minDurationSec?: number, truncateToSec?: number, mode?: "truncate"|"compress", compressPercent?: number, crossfadeMs?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function truncateSilenceAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const inLen = chs[0].length;
  const fs = Math.max(8000, Number(options.sampleRate ?? 44100));
  const thresholdDb = Number(options.thresholdDb ?? -40);
  const threshLin = Math.pow(10, thresholdDb / 20);
  const minFrames = Math.max(
    1,
    Math.round(Math.max(0.01, Number(options.minDurationSec ?? 0.25)) * fs),
  );
  const truncFrames = Math.max(
    0,
    Math.round(Math.max(0, Number(options.truncateToSec ?? 0.05)) * fs),
  );
  const mode =
    String(options.mode || "truncate").toLowerCase() === "compress"
      ? "compress"
      : "truncate";
  const compFrac = clamp(Number(options.compressPercent ?? 50) / 100, 0, 1);
  const xfadeFrames = Math.max(
    0,
    Math.round((clamp(Number(options.crossfadeMs ?? 5), 0, 50) / 1000) * fs),
  );

  // Identify contiguous silent runs across all channels
  /** @type {Array<{ start: number, end: number, length: number }>} */
  const truncRegions = [];
  let runStart = -1;
  for (let i = 0; i < inLen; i++) {
    let peak = 0;
    for (let c = 0; c < chs.length; c++) {
      const a = Math.abs(chs[c][i]);
      if (a > peak) peak = a;
    }
    if (peak <= threshLin) {
      if (runStart === -1) runStart = i;
    } else if (runStart !== -1) {
      const runLen = i - runStart;
      if (runLen >= minFrames) {
        truncRegions.push({ start: runStart, end: i, length: runLen });
      }
      runStart = -1;
    }
  }
  if (runStart !== -1) {
    const runLen = inLen - runStart;
    if (runLen >= minFrames) {
      truncRegions.push({ start: runStart, end: inLen, length: runLen });
    }
  }

  if (truncRegions.length === 0) {
    return {
      channels: chs.map((c) => new Float32Array(c)),
      meta: {
        mode,
        thresholdDb,
        regionsTruncated: 0,
        removedFrames: 0,
        removedSec: 0,
        inputFrames: inLen,
        outputFrames: inLen,
      },
    };
  }

  // Build list of kept frame ranges [start, end)
  /** @type {Array<{ start: number, end: number }>} */
  const keptRanges = [];
  let cursor = 0;
  let removedFrames = 0;
  let regionsTruncated = 0;

  for (const reg of truncRegions) {
    const keepLen =
      mode === "compress"
        ? Math.min(reg.length, Math.max(0, Math.round(reg.length * compFrac)))
        : Math.min(reg.length, truncFrames);

    if (keepLen >= reg.length) {
      continue;
    }

    regionsTruncated++;
    removedFrames += reg.length - keepLen;
    const keepLeft = Math.floor(keepLen / 2);
    const keepRight = keepLen - keepLeft;

    const leftEnd = reg.start + keepLeft;
    if (leftEnd > cursor) {
      keptRanges.push({ start: cursor, end: leftEnd });
    }
    cursor = reg.end - keepRight;
  }
  if (cursor < inLen) {
    keptRanges.push({ start: cursor, end: inLen });
  }

  let outLen = 0;
  for (const r of keptRanges) {
    outLen += r.end - r.start;
  }
  if (outLen === 0) {
    const fallbackLen = Math.min(inLen, Math.max(1, truncFrames || 1));
    return {
      channels: chs.map((ch) => ch.slice(0, fallbackLen)),
      meta: {
        mode,
        thresholdDb,
        regionsTruncated,
        removedFrames: Math.max(0, inLen - fallbackLen),
        removedSec: Math.max(0, inLen - fallbackLen) / fs,
        inputFrames: inLen,
        outputFrames: fallbackLen,
      },
    };
  }

  const out = chs.map((src) => {
    const dst = new Float32Array(outLen);
    let writePos = 0;
    for (let idx = 0; idx < keptRanges.length; idx++) {
      const range = keptRanges[idx];
      const segLen = range.end - range.start;
      dst.set(src.subarray(range.start, range.end), writePos);

      // Apply short smoothing ramp at splice boundaries between truncated gaps
      if (idx > 0 && xfadeFrames > 0) {
        const ramp = Math.min(xfadeFrames, segLen, writePos);
        if (ramp > 1) {
          const leftEndVal = dst[writePos - 1];
          const rightStartVal = dst[writePos];
          for (let j = 0; j < ramp; j++) {
            const u = (j + 1) / (ramp + 1);
            dst[writePos + j] = leftEndVal * (1 - u) + dst[writePos + j] * u;
            dst[writePos - 1 - j] =
              rightStartVal * (1 - u) + dst[writePos - 1 - j] * u;
          }
        }
      }

      writePos += segLen;
    }
    return dst;
  });

  return {
    channels: out,
    meta: {
      mode,
      thresholdDb,
      regionsTruncated,
      removedFrames,
      removedSec: Number((removedFrames / fs).toFixed(4)),
      inputFrames: inLen,
      outputFrames: outLen,
    },
  };
}
