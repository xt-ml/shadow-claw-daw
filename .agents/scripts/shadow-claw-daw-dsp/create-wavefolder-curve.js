/**
 * Generates a non-linear wavefolding / saturation curve for WaveShaperNode.
 * Ported from openDAW waveshaper & fold devices.
 *
 * @param {number} driveDb - Drive in decibels (0 to 24 dB).
 * @param {number} numSamples - Curve resolution (default 1024).
 * @returns {Float32Array<ArrayBuffer>} Transfer function from -1 to 1.
 */
export function createWavefolderCurve(driveDb = 6, numSamples = 1024) {
  const curve = new Float32Array(numSamples);
  const gain = Math.pow(10, driveDb / 20);

  for (let i = 0; i < numSamples; i++) {
    // Map i from [0, numSamples - 1] to [-1, 1]
    const x = (i * 2) / (numSamples - 1) - 1;
    const driven = x * gain;
    // Folding / soft saturation function: sin(driven) bounded smoothly
    if (Math.abs(driven) <= 1.0) {
      curve[i] = Math.sin((driven * Math.PI) / 2);
    } else {
      // Fold back around [-1, 1]
      const folded = Math.sin(driven);
      curve[i] = Math.tanh(folded);
    }
  }
  return curve;
}
