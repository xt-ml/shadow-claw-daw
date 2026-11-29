function createSeededRng(seed) {
  if (seed === undefined || seed === null) {
    return () => Math.random();
  }
  let state = Number(seed) >>> 0 || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
/**
 * Generate White, Pink (Paul Kellet), or Brownian noise.
 *
 * @param {{ type?: "white"|"pink"|"brownian", durationSec?: number, amplitude?: number, sampleRate?: number, seed?: number }} [options]
 * @returns {{ channels: Float32Array[], sampleRate: number, durationSec: number }}
 */
export function generateNoiseAudio(options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const durationSec = Math.max(0.01, Number(options.durationSec ?? 1.0));
  const amplitude = Math.max(0, Math.min(1, Number(options.amplitude ?? 0.5)));
  const type = String(options.type || "white").toLowerCase();
  const numFrames = Math.max(1, Math.round(durationSec * sampleRate));
  const pcm = new Float32Array(numFrames);
  const rand = createSeededRng(options.seed);

  if (type === "pink") {
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    const amp = amplitude * 0.129;
    for (let i = 0; i < numFrames; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + 0.0555179 * white;
      b1 = 0.99332 * b1 + 0.0750759 * white;
      b2 = 0.969 * b2 + 0.153852 * white;
      b3 = 0.8665 * b3 + 0.3104856 * white;
      b4 = 0.55 * b4 + 0.5329522 * white;
      b5 = -0.7616 * b5 - 0.016898 * white;
      pcm[i] = Math.max(
        -1,
        Math.min(1, amp * (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362)),
      );
      b6 = white * 0.115926;
    }
  } else if (type === "brownian" || type === "brown") {
    const leakage = Math.min(0.9999, (sampleRate - 144) / sampleRate);
    const scaling = Math.max(0.01, 9.0 / Math.sqrt(sampleRate));
    let y = 0;
    for (let i = 0; i < numFrames; i++) {
      const white = rand() * 2 - 1;
      const z = leakage * y + white * scaling;
      y = Math.abs(z) > 1.0 ? leakage * y - white * scaling : z;
      pcm[i] = Math.max(-1, Math.min(1, amplitude * y));
    }
  } else {
    for (let i = 0; i < numFrames; i++) {
      pcm[i] = amplitude * (rand() * 2 - 1);
    }
  }

  return { channels: [pcm], sampleRate, durationSec: numFrames / sampleRate };
}
