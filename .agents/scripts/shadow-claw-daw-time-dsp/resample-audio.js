import { clamp } from "./clamp.js";
import { normalizeChannels } from "./normalize-channels.js";

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}
/**
 * Cubic Catmull-Rom resampler changing playback speed/length and pitch together.
 *
 * @param {Float32Array[]} channels
 * @param {{ rate?: number, targetLength?: number | null }} [options]
 * @returns {{ channels: Float32Array[], meta: Object }}
 */
export function resampleAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const inLen = chs[0].length;
  if (inLen === 0) {
    return {
      channels: chs.map(() => new Float32Array(0)),
      meta: { rate: 1, inputFrames: 0, outputFrames: 0 },
    };
  }

  const effectiveRate = clamp(Number(options.rate ?? 1.0) || 1.0, 0.25, 4.0);
  const outLen =
    options.targetLength !== null && options.targetLength !== undefined
      ? Math.max(1, Math.round(Number(options.targetLength)))
      : Math.max(1, Math.round(inLen / effectiveRate));

  const step = inLen / outLen;
  const out = chs.map((ch) => {
    const dst = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = Math.min(inLen - 1, i * step);
      const i0 = Math.floor(pos);
      const t = pos - i0;
      const p0 = ch[Math.max(0, i0 - 1)];
      const p1 = ch[i0];
      const p2 = ch[Math.min(inLen - 1, i0 + 1)];
      const p3 = ch[Math.min(inLen - 1, i0 + 2)];
      dst[i] = clamp(catmullRom(p0, p1, p2, p3, t), -1, 1);
    }
    return dst;
  });

  return {
    channels: out,
    meta: {
      rate: effectiveRate,
      inputFrames: inLen,
      outputFrames: outLen,
    },
  };
}
