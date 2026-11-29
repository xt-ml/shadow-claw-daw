/** @import { AudioContextLike } from "../types.js" */

/**
 * Build a band-limited PeriodicWave for a pulse wave with duty cycle `pulseWidth`.
 * @param {AudioContextLike} ctx
 * @param {number} [pulseWidth=0.5]
 * @returns {PeriodicWave}
 */
export function getPulseWave(ctx, pulseWidth = 0.5) {
  const d = Math.max(0.05, Math.min(0.95, Number(pulseWidth || 0.5)));
  const nHarmonics = 64;
  const real = new Float32Array(nHarmonics);
  const imag = new Float32Array(nHarmonics);
  for (let n = 1; n < nHarmonics; n++) {
    imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * d);
  }
  return ctx.createPeriodicWave(real, imag);
}
