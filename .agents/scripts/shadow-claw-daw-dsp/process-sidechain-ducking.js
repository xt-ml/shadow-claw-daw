/**
 * Dynamic Sidechain Gain Ducking Processor.
 * Ported from claw-daw mix_engine sidechain ducking.
 *
 * @param {Float32Array} targetLeft
 * @param {Float32Array} targetRight
 * @param {Float32Array} triggerBuffer
 * @param {Record<string, any>} [options={}]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processSidechainDucking(
  targetLeft,
  targetRight,
  triggerBuffer,
  options = {},
  sampleRate = 44100,
) {
  const len = targetLeft.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);

  const thresholdDb = options.thresholdDb ?? -18.0;
  const depthDb = options.depthDb ?? 18.0;
  const attackMs = options.attackMs ?? 5.0;
  const releaseMs = options.releaseMs ?? 80.0;

  const thresholdGain = Math.pow(10, thresholdDb / 20);

  const attackCoeff = Math.exp(
    -1.0 / (Math.max(0.001, attackMs / 1000) * sampleRate),
  );
  const releaseCoeff = Math.exp(
    -1.0 / (Math.max(0.001, releaseMs / 1000) * sampleRate),
  );

  let triggerEnv = 0;

  for (let i = 0; i < len; i++) {
    const trigVal = Math.abs(triggerBuffer[i] || 0);
    if (trigVal > triggerEnv) {
      triggerEnv = trigVal + (triggerEnv - trigVal) * attackCoeff;
    } else {
      triggerEnv = trigVal + (triggerEnv - trigVal) * releaseCoeff;
    }

    let duckGain = 1.0;
    if (triggerEnv > thresholdGain) {
      const trigDb = 20 * Math.log10(Math.max(1e-5, triggerEnv));
      const overDb = trigDb - thresholdDb;
      const reductionDb = Math.min(
        depthDb,
        Math.max(0, overDb * (depthDb / 12)),
      );
      duckGain = Math.pow(10, -reductionDb / 20);
    }

    outLeft[i] = Math.max(-1, Math.min(1, targetLeft[i] * duckGain));
    outRight[i] = Math.max(-1, Math.min(1, targetRight[i] * duckGain));
  }

  return { outLeft, outRight };
}
