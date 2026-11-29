/**
 * Mid-Side stereo width and pan positioning processor.
 * Ported from openDAW packages/lib/dsp/src/stereo.ts.
 *
 * @param {Float32Array} left - Left channel frames.
 * @param {Float32Array} right - Right channel frames.
 * @param {number} width - Stereo width factor (0 = mono, 1 = normal, 2 = extra wide).
 * @param {number} pan - Stereo pan (-1 left, 0 center, +1 right).
 * @param {boolean} invertL - Invert phase of left channel.
 * @param {boolean} invertR - Invert phase of right channel.
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processStereoTool(
  left,
  right,
  width = 1.0,
  pan = 0.0,
  invertL = false,
  invertR = false,
) {
  const len = left.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);

  // Equal-power pan factors
  const panRad = ((pan + 1) * Math.PI) / 4;
  const panGainL = Math.cos(panRad) * Math.SQRT2;
  const panGainR = Math.sin(panRad) * Math.SQRT2;

  const signL = invertL ? -1 : 1;
  const signR = invertR ? -1 : 1;

  for (let i = 0; i < len; i++) {
    const l = left[i] * signL;
    const r = right[i] * signR;

    // Mid / Side decomposition
    const mid = (l + r) * 0.5;
    const side = (l - r) * 0.5 * width;

    // Reconstruct stereo and apply pan
    outLeft[i] = Math.max(-1, Math.min(1, (mid + side) * panGainL));
    outRight[i] = Math.max(-1, Math.min(1, (mid - side) * panGainR));
  }

  return { outLeft, outRight };
}
