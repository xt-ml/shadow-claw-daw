/**
 * Detect silent regions below thresholdDb lasting at least minDurationSec.
 *
 * @param {Float32Array[]} channels
 * @param {{ thresholdDb?: number, minDurationSec?: number, sampleRate?: number }} [options]
 * @returns {Array<{ startSec: number, endSec: number, durationSec: number }>}
 */
export function findSilenceRegions(channels, options = {}) {
  const chs = Array.isArray(channels) && channels.length > 0 ? channels : [];
  const len = chs[0]?.length || 0;
  if (len === 0) return [];
  const sr = Math.max(1, Number(options.sampleRate ?? 44100));
  const thresholdDb = Number(options.thresholdDb ?? -40);
  const thresholdAmp = Math.pow(10, thresholdDb / 20);
  const minDurationSec = Math.max(0.01, Number(options.minDurationSec ?? 0.25));
  const windowSamples = Math.max(1, Math.round(0.01 * sr)); // 10 ms RMS window

  /** @type {Array<{ startSec: number, endSec: number, durationSec: number }>} */
  const regions = [];
  let silentStart = -1;
  for (let start = 0; start < len; start += windowSamples) {
    const end = Math.min(len, start + windowSamples);
    let maxRms = 0;
    for (const ch of chs) {
      let sumSq = 0;
      for (let i = start; i < end; i++) sumSq += ch[i] * ch[i];
      const rms = Math.sqrt(sumSq / Math.max(1, end - start));
      if (rms > maxRms) maxRms = rms;
    }

    if (maxRms <= thresholdAmp) {
      if (silentStart === -1) silentStart = start;
    } else if (silentStart !== -1) {
      const dur = (start - silentStart) / sr;
      if (dur >= minDurationSec) {
        regions.push({
          startSec: silentStart / sr,
          endSec: start / sr,
          durationSec: dur,
        });
      }
      silentStart = -1;
    }
  }
  if (silentStart !== -1) {
    const dur = (len - silentStart) / sr;
    if (dur >= minDurationSec) {
      regions.push({
        startSec: silentStart / sr,
        endSec: len / sr,
        durationSec: dur,
      });
    }
  }

  return regions;
}
