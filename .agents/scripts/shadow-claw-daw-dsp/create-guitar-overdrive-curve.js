/**
 * Generates an asymmetric warm tube overdrive curve for guitar amp / cabinet distortion.
 *
 * @param {number} driveDb - Overdrive gain boost in dB (default: 12 dB).
 * @param {number} warmth - Even-harmonic warmth asymmetry (0.0 to 1.0).
 * @param {number} numSamples - Curve resolution (default: 1024).
 * @returns {Float32Array<ArrayBuffer>} Transfer function from -1 to 1.
 */
export function createGuitarOverdriveCurve(
  driveDb = 12,
  warmth = 0.4,
  numSamples = 1024,
) {
  const curve = new Float32Array(numSamples);
  const gain = Math.pow(10, driveDb / 20);

  for (let i = 0; i < numSamples; i++) {
    const x = (i * 2) / (numSamples - 1) - 1;
    const driven = x * gain;
    // Asymmetric soft-clipping saturation
    const soft = driven / (1.0 + Math.abs(driven));
    // Warm 2nd harmonic tone contour
    const warm = soft + warmth * 0.2 * (1.0 - Math.abs(x)) * x;
    curve[i] = Math.max(-1.0, Math.min(1.0, warm));
  }
  return curve;
}
