import { normalizeChannels } from "./normalize-channels.js";

/**
 * Detect and linearly interpolate narrow impulse clicks/pops.
 *
 * @param {Float32Array[]} channels
 * @param {{ threshold?: number, maxClickWidth?: number }} [options]
 * @returns {{ channels: Float32Array[], meta: { clicksRemoved: number } }}
 */
export function removeClicksAudio(channels, options = {}) {
  const chs = normalizeChannels(channels);
  const threshold = Math.max(1, Number(options.threshold ?? 200));
  const maxClickWidth = Math.max(4, Math.round(options.maxClickWidth ?? 20));
  let clicksRemoved = 0;

  const out = chs.map((ch) => {
    const len = ch.length;
    const dst = new Float32Array(ch);
    if (len < 32) return dst;

    let sep = 2048;
    while (sep > Math.floor(len / 2) && sep > 16) {
      sep >>= 1;
    }
    const s2 = Math.floor(sep / 2);

    const b2 = new Float32Array(len);
    const msSeq = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      b2[i] = dst[i] * dst[i];
      msSeq[i] = b2[i];
    }

    let step = 1;
    while (step < sep) {
      for (let j = 0; j < len - step; j++) {
        msSeq[j] += msSeq[j + step];
      }
      step *= 2;
    }
    const effectiveSep = step;
    for (let i = 0; i < len - effectiveSep; i++) {
      msSeq[i] /= effectiveSep;
    }

    for (
      let wrc = Math.max(1, Math.floor(maxClickWidth / 4));
      wrc >= 1;
      wrc = Math.floor(wrc / 2)
    ) {
      const ww = Math.max(2, Math.floor(maxClickWidth / wrc));
      let left = 0;
      const limit = len - effectiveSep - ww - s2;
      for (let i = 0; i < limit; i++) {
        let msw = 0;
        for (let j = 0; j < ww; j++) {
          msw += b2[i + s2 + j];
        }
        msw /= ww;

        if (msw >= (threshold * msSeq[i]) / 10) {
          if (left === 0) left = i + s2;
        } else if (left !== 0) {
          const rightEnd = i + ww + s2;
          if (i - left + s2 <= ww * 2 && rightEnd < len) {
            const lv = dst[left];
            const rv = dst[rightEnd];
            const span = Math.max(1, rightEnd - left);
            for (let j = left; j < rightEnd; j++) {
              dst[j] = (rv * (j - left) + lv * (rightEnd - j)) / span;
              b2[j] = dst[j] * dst[j];
            }
            clicksRemoved++;
          }
          left = 0;
        }
      }
    }
    return dst;
  });

  return { channels: out, meta: { clicksRemoved } };
}
