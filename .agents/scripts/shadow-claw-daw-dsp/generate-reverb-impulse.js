/**
 * Generates algorithmic stereo impulse response for plate/room reverb.
 * Suitable for loading into Web Audio ConvolverNode or offline convolution.
 *
 * @param {number} sampleRate - Context sample rate (e.g. 44100).
 * @param {number} decaySec - Reverb decay time in seconds (0.1 to 5.0).
 * @param {number} damping - High-frequency absorption factor (0.0 to 1.0).
 * @param {number} preDelayMs - Pre-delay before reflections in milliseconds.
 * @returns {{ left: Float32Array, right: Float32Array }}
 */
export function generateReverbImpulse(
  sampleRate = 44100,
  decaySec = 1.5,
  damping = 0.5,
  preDelayMs = 20,
) {
  const numFrames = Math.max(128, Math.round(sampleRate * decaySec));
  const preDelayFrames = Math.round((preDelayMs / 1000) * sampleRate);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);

  const decayConstant = -3 / (decaySec * sampleRate); // T60 decay

  let lpL = 0;
  let lpR = 0;
  const dampCoeff = Math.min(0.95, Math.max(0.05, 1.0 - damping * 0.7));

  for (let i = 0; i < numFrames; i++) {
    if (i < preDelayFrames) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }

    const t = i - preDelayFrames;
    const env = Math.exp(decayConstant * t);

    // Filtered pseudo-random noise burst simulating dense room diffuse reflections
    const noiseL = (Math.random() * 2 - 1) * env;
    const noiseR = (Math.random() * 2 - 1) * env;

    lpL = lpL * (1 - dampCoeff) + noiseL * dampCoeff;
    lpR = lpR * (1 - dampCoeff) + noiseR * dampCoeff;

    left[i] = lpL;
    right[i] = lpR;
  }

  return { left, right };
}
