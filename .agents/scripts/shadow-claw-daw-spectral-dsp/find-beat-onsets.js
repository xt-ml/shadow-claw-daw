/**
 * Detect rhythmic beat/transient onsets via positive energy flux and estimate BPM.
 *
 * @param {Float32Array[]} channels
 * @param {{ sampleRate?: number, thresholdMultiplier?: number, minBpm?: number, maxBpm?: number }} [options]
 * @returns {{ onsets: number[], estimatedBpm: number }}
 */
export function findBeatOnsets(channels, options = {}) {
  const chs = Array.isArray(channels) && channels.length > 0 ? channels : [];
  const len = chs[0]?.length || 0;
  if (len === 0) return { onsets: [], estimatedBpm: 120 };

  const sr = Math.max(1, Number(options.sampleRate ?? 44100));
  const hop = Math.max(64, Math.round(0.01 * sr)); // 10 ms frames
  const frameCount = Math.floor(len / hop);
  if (frameCount < 3) return { onsets: [], estimatedBpm: 120 };

  const energies = new Float32Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const start = f * hop;
    const end = start + hop;
    let sumSq = 0;
    for (const ch of chs) {
      for (let i = start; i < end; i++) sumSq += ch[i] * ch[i];
    }
    energies[f] = Math.sqrt(sumSq / (hop * chs.length));
  }

  const flux = new Float32Array(frameCount);
  let meanFlux = 0;
  for (let f = 1; f < frameCount; f++) {
    const d = Math.max(0, energies[f] - energies[f - 1]);
    flux[f] = d;
    meanFlux += d;
  }
  meanFlux /= frameCount;

  const mult = Number(options.thresholdMultiplier ?? 2.2);
  const thresh = Math.max(1e-4, meanFlux * mult);
  const minGapFrames = Math.max(1, Math.round((0.18 * sr) / hop));
  /** @type {number[]} */
  const onsets = [];
  let lastFrame = -minGapFrames;

  for (let f = 1; f < frameCount - 1; f++) {
    if (
      flux[f] > thresh &&
      flux[f] >= flux[f - 1] &&
      flux[f] >= flux[f + 1] &&
      f - lastFrame >= minGapFrames
    ) {
      onsets.push(Number(((f * hop) / sr).toFixed(4)));
      lastFrame = f;
    }
  }

  let estimatedBpm = 120;
  if (onsets.length >= 2) {
    const intervals = [];
    for (let i = 1; i < onsets.length; i++) {
      const dt = onsets[i] - onsets[i - 1];
      if (dt > 0.15 && dt < 2.0) intervals.push(dt);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const medianDt = intervals[Math.floor(intervals.length / 2)];
      let bpm = 60 / medianDt;
      const minBpm = Number(options.minBpm ?? 60);
      const maxBpm = Number(options.maxBpm ?? 200);
      while (bpm < minBpm) bpm *= 2;
      while (bpm > maxBpm) bpm /= 2;
      estimatedBpm = Math.round(bpm);
    }
  }

  return { onsets, estimatedBpm };
}
