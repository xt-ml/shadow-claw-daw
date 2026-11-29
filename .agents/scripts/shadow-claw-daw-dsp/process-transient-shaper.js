/**
 * Fast/Slow Envelope Transient Shaper.
 * Ported from claw-daw/claw_daw/audio/transient.py.
 *
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {Record<string, any>} [options={}]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processTransientShaper(
  left,
  right,
  options = {},
  sampleRate = 44100,
) {
  const len = left.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);

  const atk = Math.max(-1.0, Math.min(1.0, options.attack ?? 0.0));
  const sus = Math.max(-1.0, Math.min(1.0, options.sustain ?? 0.0));

  if (Math.abs(atk) < 1e-5 && Math.abs(sus) < 1e-5) {
    outLeft.set(left);
    outRight.set(right);
    return { outLeft, outRight };
  }

  const winFast = Math.max(1, Math.round(sampleRate * 0.002)); // 2ms
  const winSlow = Math.max(1, Math.round(sampleRate * 0.03)); // 30ms

  function computeEnv(sig, win) {
    const env = new Float32Array(sig.length);
    let s = 0.0;
    const buf = new Float32Array(win);
    let bi = 0;
    for (let i = 0; i < sig.length; i++) {
      const ax = Math.abs(sig[i]);
      s -= buf[bi];
      buf[bi] = ax;
      s += ax;
      bi = (bi + 1) % win;
      env[i] = s / win;
    }
    return env;
  }

  const efL = computeEnv(left, winFast);
  const esL = computeEnv(left, winSlow);
  const efR = computeEnv(right, winFast);
  const esR = computeEnv(right, winSlow);

  let maxSlowL = 1e-6;
  let maxSlowR = 1e-6;
  for (let i = 0; i < len; i++) {
    if (esL[i] > maxSlowL) maxSlowL = esL[i];
    if (esR[i] > maxSlowR) maxSlowR = esR[i];
  }

  const eps = 1e-6;
  for (let i = 0; i < len; i++) {
    const transL = Math.max(0.0, efL[i] - esL[i]);
    const transR = Math.max(0.0, efR[i] - esR[i]);

    const gAtkL = 1.0 + atk * (transL / (esL[i] + eps));
    const gSusL = 1.0 + sus * (esL[i] / maxSlowL);
    outLeft[i] = Math.max(-1.0, Math.min(1.0, left[i] * gAtkL * gSusL));

    const gAtkR = 1.0 + atk * (transR / (esR[i] + eps));
    const gSusR = 1.0 + sus * (esR[i] / maxSlowR);
    outRight[i] = Math.max(-1.0, Math.min(1.0, right[i] * gAtkR * gSusR));
  }

  return { outLeft, outRight };
}
