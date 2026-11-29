/**
 * Computes normalized peak amplitudes (0.0 to 1.0) from raw PCM samples
 * for rendering multi-resolution waveform previews on timeline clips.
 *
 * @param {Float32Array | number[] | { getChannelData: (channel?: number) => Float32Array }} source - PCM samples or AudioBuffer
 * @param {number} [numPeaks=32] - Number of peak buckets to calculate
 * @returns {number[]} Array of normalized peak heights between 0.0 and 1.0
 */
export function computeWaveformPeaks(source, numPeaks = 32) {
  if (!source || numPeaks <= 0) return [];

  /** @type {Float32Array | number[]} */
  let pcm;
  if (
    typeof source === "object" &&
    "getChannelData" in source &&
    typeof source.getChannelData === "function"
  ) {
    pcm = source.getChannelData(0);
  } else if (source instanceof Float32Array || Array.isArray(source)) {
    pcm = source;
  } else {
    return [];
  }

  const length = pcm.length;
  if (length === 0) return new Array(numPeaks).fill(0);

  const blockSize = Math.floor(length / numPeaks);
  const peaks = new Array(numPeaks);

  if (blockSize <= 1) {
    for (let i = 0; i < numPeaks; i++) {
      const val = i < length ? Math.abs(pcm[i]) : 0;
      peaks[i] = Math.min(1.0, Math.max(0.0, Number(val.toFixed(3))));
    }
    return peaks;
  }

  for (let i = 0; i < numPeaks; i++) {
    const start = i * blockSize;
    const end = i === numPeaks - 1 ? length : start + blockSize;
    let max = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(pcm[j]);
      if (abs > max) max = abs;
    }
    peaks[i] = Math.min(1.0, Math.max(0.0, Number(max.toFixed(3))));
  }

  return peaks;
}
