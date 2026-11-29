import { normalizeChannels } from "./normalize-channels.js";

/**
 * Locate the nearest upward zero crossing inside a 10ms window around targetSample.
 *
 * @param {Float32Array[]} channels
 * @param {number} targetSample
 * @param {number} [sampleRate=44100]
 * @returns {{ sampleIndex: number, timeSec: number, score: number }}
 */
export function findNearestZeroCrossing(
  channels,
  targetSample,
  sampleRate = 44100,
) {
  const chs = normalizeChannels(channels);
  const len = chs[0]?.length || 0;
  if (len === 0) {
    return { sampleIndex: 0, timeSec: 0, score: 0 };
  }

  const center = Math.max(0, Math.min(len - 1, Math.round(targetSample || 0)));
  const windowSize = Math.max(2, Math.round(sampleRate / 100));
  const halfWin = Math.floor(windowSize / 2);
  const start = Math.max(0, center - halfWin);
  const end = Math.min(len, start + windowSize);
  const span = Math.max(1, end - start);

  const dist = new Float64Array(span);
  for (const ch of chs) {
    let prev = start > 0 ? ch[start - 1] : ch[start];
    for (let i = 0; i < span; i++) {
      const idx = start + i;
      const sample = ch[idx];
      let score = Math.abs(sample);
      if (prev * sample > 0) {
        score += 0.4; // same sign: not a crossing
      } else if (prev > 0) {
        score += 0.1; // downward crossing penalty
      }
      dist[i] += score;
      prev = sample;
    }
  }

  let bestOffset = center - start;
  let minScore = Infinity;
  for (let i = 0; i < span; i++) {
    const distancePenalty =
      0.1 * (Math.abs(start + i - center) / Math.max(1, halfWin));
    const total = dist[i] + distancePenalty;
    if (total < minScore) {
      minScore = total;
      bestOffset = i;
    }
  }

  const sampleIndex = start + bestOffset;
  return {
    sampleIndex,
    timeSec: sampleIndex / (sampleRate || 44100),
    score: minScore,
  };
}
