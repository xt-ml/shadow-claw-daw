import { SCALE_INTERVALS } from "./scale-intervals.js";

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
/**
 * Real-Time Monophonic Pitch Snapping & Autotune DSP.
 * Ported from openDAW crates/dsp/src/autotune.rs & docs/autotune.md.
 *
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {Record<string, any>} [options={}]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array, detectedPitch: number, targetPitch: number }}
 */
export function processAutotune(left, right, options = {}, sampleRate = 44100) {
  const len = left.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);

  const keyName = String(options.key || "C").toUpperCase();
  const scaleName = String(options.scale || "chromatic").toLowerCase();
  const retune = Math.max(0, Math.min(1, options.retune ?? 0.8)); // 0=loose, 1=hard
  const amount = Math.max(0, Math.min(1, options.amount ?? 1.0));
  const shift = options.shift ?? 0; // semitones (-12 to +12)

  const rootClass = Math.max(0, NOTE_NAMES.indexOf(keyName));
  const intervals = SCALE_INTERVALS[scaleName] || SCALE_INTERVALS.chromatic;
  const allowedClasses = new Set(intervals.map((i) => (rootClass + i) % 12));

  // Autocorrelation pitch detection on mono mix
  let bestPeriod = 0;
  let maxCorr = 0;
  const minPeriod = Math.floor(sampleRate / 1000); // 1000 Hz ceiling
  const maxPeriod = Math.floor(sampleRate / 60); // 60 Hz floor

  for (
    let period = minPeriod;
    period < maxPeriod && period < len / 2;
    period++
  ) {
    let corr = 0;
    let norm = 0;
    const testLen = Math.min(len - period, 512);
    for (let i = 0; i < testLen; i++) {
      const mono = 0.5 * (left[i] + right[i]);
      const monoDelayed = 0.5 * (left[i + period] + right[i + period]);
      corr += mono * monoDelayed;
      norm += mono * mono;
    }
    const coeff = norm > 1e-4 ? corr / norm : 0;
    if (coeff > maxCorr) {
      maxCorr = coeff;
      bestPeriod = period;
    }
  }

  let detectedPitch = 440;
  if (bestPeriod > 0) {
    detectedPitch = sampleRate / bestPeriod;
  }

  // Convert Hz to fractional MIDI pitch
  const midiPitch = 69 + 12 * Math.log2(Math.max(20, detectedPitch) / 440);
  const currentPitchClass = Math.round(midiPitch) % 12;

  // Find nearest allowed pitch class
  let targetClass = currentPitchClass;
  let minDistance = Infinity;
  for (let d = -6; d <= 6; d++) {
    const candidateClass = (currentPitchClass + d + 12) % 12;
    if (allowedClasses.has(candidateClass)) {
      if (Math.abs(d) < minDistance) {
        minDistance = Math.abs(d);
        targetClass = candidateClass;
      }
    }
  }

  const snappedMidi =
    Math.round(midiPitch) +
    ((targetClass - currentPitchClass + 18) % 12) -
    6 +
    shift;
  const targetPitch = 440 * Math.pow(2, (snappedMidi - 69) / 12);

  // Compute pitch shift ratio based on retune speed & amount
  const idealRatio = targetPitch / Math.max(20, detectedPitch);
  const effectiveRatio =
    1.0 + (idealRatio - 1.0) * amount * (0.2 + 0.8 * retune);

  // Granular pitch shift resampler
  for (let i = 0; i < len; i++) {
    const readPos = i * effectiveRatio;
    const idx0 = Math.floor(readPos) % len;
    const idx1 = (idx0 + 1) % len;
    const frac = readPos - Math.floor(readPos);

    outLeft[i] = Math.max(
      -1,
      Math.min(1, left[idx0] * (1 - frac) + left[idx1] * frac),
    );
    outRight[i] = Math.max(
      -1,
      Math.min(1, right[idx0] * (1 - frac) + right[idx1] * frac),
    );
  }

  return { outLeft, outRight, detectedPitch, targetPitch };
}
