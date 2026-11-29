/**
 * Compute min, max, and RMS amplitude buckets over a slice of PCM samples.
 *
 * @param {Float32Array|number[]} pcm
 * @param {number} [buckets=200]
 * @param {{ startFrame?: number, endFrame?: number|null }} [range]
 * @returns {Array<{ min: number, max: number, rms: number }>}
 */
export function computeWaveformEnvelope(
  pcm,
  buckets = 200,
  { startFrame = 0, endFrame = null } = {},
) {
  if (!pcm || pcm.length === 0 || buckets <= 0) return [];
  const total = pcm.length;
  const s = Math.max(0, Math.min(total - 1, Math.floor(startFrame || 0)));
  const e =
    endFrame === null || endFrame === undefined
      ? total
      : Math.max(s + 1, Math.min(total, Math.ceil(endFrame)));
  const span = e - s;
  if (span <= 0) return [];

  const count = Math.max(1, Math.round(buckets));
  const out = new Array(count);
  for (let i = 0; i < count; i++) {
    const bStart = s + Math.floor((i * span) / count);
    const bEnd = Math.max(bStart + 1, s + Math.floor(((i + 1) * span) / count));
    let min = Infinity;
    let max = -Infinity;
    let sumSq = 0;
    let n = 0;
    for (let j = bStart; j < bEnd && j < e; j++) {
      const v = pcm[j];
      if (v < min) min = v;
      if (v > max) max = v;
      sumSq += v * v;
      n++;
    }
    if (n === 0) {
      out[i] = { min: 0, max: 0, rms: 0 };
    } else {
      out[i] = {
        min,
        max,
        rms: Math.sqrt(sumSq / n),
      };
    }
  }
  return out;
}
