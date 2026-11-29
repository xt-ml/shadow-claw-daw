import { clamp } from "./clamp.js";
import { resampleAudio } from "./resample-audio.js";

/**
 * Change speed (tempo + pitch simultaneously via resampling).
 * Supports `rate` multiplier or `percentChange` (e.g. -25 for -25%).
 *
 * @param {Float32Array[]} channels
 * @param {{ rate?: number | null, percentChange?: number | null }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function changeSpeedAudio(channels, options = {}) {
  let effectiveRate = 1.0;
  if (
    options.percentChange !== null &&
    options.percentChange !== undefined &&
    Number.isFinite(Number(options.percentChange))
  ) {
    effectiveRate = 1 + Number(options.percentChange) / 100;
  } else if (options.rate !== null && options.rate !== undefined) {
    effectiveRate = Number(options.rate);
  }
  const safeRate = clamp(
    Number.isFinite(effectiveRate) && effectiveRate > 0 ? effectiveRate : 1.0,
    0.25,
    4.0,
  );
  return resampleAudio(channels, { rate: safeRate });
}
