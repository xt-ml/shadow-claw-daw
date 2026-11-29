/**
 * Lookahead Brickwall Peak Limiter & Maximizer with Automatic Makeup Gain.
 * Ported from openDAW crates/stock-devices/device-maximizer.
 *
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {Record<string, any>} [options={}]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array, reductionDb: number }}
 */
export function processMaximizer(
  left,
  right,
  options = {},
  sampleRate = 44100,
) {
  const len = left.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);
  const thresholdDb = options.threshold ?? -6.0;
  const ceilingDb = options.ceiling ?? -0.1;
  const lookaheadMs = options.lookahead ? (options.lookaheadMs ?? 5.0) : 0.0;
  const releaseSec = options.release ?? 0.15;

  const thresholdGain = Math.pow(10, thresholdDb / 20);
  const ceilingGain = Math.pow(10, ceilingDb / 20);
  const makeupGain = ceilingGain / Math.max(1e-4, thresholdGain);

  const lookaheadFrames = Math.round((lookaheadMs / 1000) * sampleRate);
  const releaseCoeff = Math.exp(
    -1.0 / (Math.max(0.01, releaseSec) * sampleRate),
  );

  let envelope = 0;
  let minGainReduction = 1.0;
  const gains = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const peak = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (peak > envelope) {
      envelope = peak;
    } else {
      envelope = envelope * releaseCoeff + peak * (1.0 - releaseCoeff);
    }

    let g = 1.0;
    if (envelope > thresholdGain) {
      g = thresholdGain / envelope;
    }
    gains[i] = g;
    if (g < minGainReduction) {
      minGainReduction = g;
    }
  }

  for (let i = 0; i < len; i++) {
    const gainIdx = Math.min(len - 1, i + lookaheadFrames);
    const g = gains[gainIdx] * makeupGain;
    const l = left[i] * g;
    const r = right[i] * g;
    outLeft[i] = Math.max(-ceilingGain, Math.min(ceilingGain, l));
    outRight[i] = Math.max(-ceilingGain, Math.min(ceilingGain, r));
  }

  const reductionDb = 20 * Math.log10(Math.max(1e-5, minGainReduction));
  return { outLeft, outRight, reductionDb };
}
