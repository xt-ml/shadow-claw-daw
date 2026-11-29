/**
 * Detect clipped runs >= minConsecutive samples.
 * Ported from Audacity FindClippingBase.
 *
 * @param {Float32Array[]} channels
 * @param {{ threshold?: number, minConsecutive?: number, sampleRate?: number }} [options]
 * @returns {Array<{ channel: number, startSample: number, endSample: number, lengthSamples: number, startSec: number, endSec: number }>}
 */
export function findClippingRegions(channels, options = {}) {
  const chs = Array.isArray(channels) ? channels : [];
  const threshold = Math.max(
    0.5,
    Math.min(1.0, Number(options.threshold ?? 0.999)),
  );
  const minConsecutive = Math.max(1, Math.round(options.minConsecutive ?? 3));
  const sr = Math.max(1, Number(options.sampleRate ?? 44100));
  /** @type {Array<{ channel: number, startSample: number, endSample: number, lengthSamples: number, startSec: number, endSec: number }>} */
  const regions = [];

  chs.forEach((ch, chIdx) => {
    let runStart = -1;
    for (let i = 0; i < ch.length; i++) {
      if (Math.abs(ch[i]) >= threshold) {
        if (runStart === -1) runStart = i;
      } else if (runStart !== -1) {
        const runLen = i - runStart;
        if (runLen >= minConsecutive) {
          regions.push({
            channel: chIdx,
            startSample: runStart,
            endSample: i,
            lengthSamples: runLen,
            startSec: runStart / sr,
            endSec: i / sr,
          });
        }
        runStart = -1;
      }
    }
    if (runStart !== -1) {
      const runLen = ch.length - runStart;
      if (runLen >= minConsecutive) {
        regions.push({
          channel: chIdx,
          startSample: runStart,
          endSample: ch.length,
          lengthSamples: runLen,
          startSec: runStart / sr,
          endSec: ch.length / sr,
        });
      }
    }
  });

  return regions;
}
