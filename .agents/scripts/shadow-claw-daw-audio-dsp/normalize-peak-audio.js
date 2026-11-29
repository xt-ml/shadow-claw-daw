import { cloneChannels } from "./clone-channels.js";
import { removeDcOffset } from "./remove-dc-offset.js";

/**
 * Peak-normalize channels to targetDb (default -1 dBFS), optionally removing DC offset
 * and normalizing stereo channels together or independently.
 *
 * @param {Float32Array[]} channels
 * @param {{ targetDb?: number, removeDc?: boolean, independent?: boolean }} [options]
 * @returns {{ channels: Float32Array[], meta: { targetDb: number, peakBefore: number, gainAppliedDb: number } }}
 */
export function normalizePeakAudio(channels, options = {}) {
  const targetDb = Number(options.targetDb ?? -1.0);
  const removeDc = options.removeDc !== false;
  const independent = Boolean(options.independent);
  const targetAmp = Math.pow(10, targetDb / 20);

  const working = removeDc
    ? removeDcOffset(channels).channels
    : cloneChannels(channels);

  const peaks = working.map((ch) => {
    let p = 0;
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i]);
      if (a > p) p = a;
    }
    return p;
  });

  const maxPeak = peaks.reduce((acc, v) => Math.max(acc, v), 0);
  if (maxPeak <= 1e-9) {
    return {
      channels: working,
      meta: { targetDb, peakBefore: 0, gainAppliedDb: 0 },
    };
  }

  let appliedFactor = targetAmp / maxPeak;
  const out = working.map((ch, idx) => {
    const chPeak = peaks[idx];
    const factor =
      independent && chPeak > 1e-9 ? targetAmp / chPeak : appliedFactor;
    const dst = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      dst[i] = Math.max(-1, Math.min(1, ch[i] * factor));
    }
    return dst;
  });

  return {
    channels: out,
    meta: {
      targetDb,
      peakBefore: maxPeak,
      gainAppliedDb: 20 * Math.log10(appliedFactor),
    },
  };
}
