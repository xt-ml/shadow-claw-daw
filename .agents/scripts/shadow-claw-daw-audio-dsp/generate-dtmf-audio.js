/**
 * ITU-T DTMF keypad low/high tone frequency pairs in Hz.
 * @type {Record<string, readonly [number, number]>}
 */
const DTMF_FREQS = Object.freeze({
  1: [697, 1209],
  2: [697, 1336],
  3: [697, 1477],
  A: [697, 1633],
  4: [770, 1209],
  5: [770, 1336],
  6: [770, 1477],
  B: [770, 1633],
  7: [852, 1209],
  8: [852, 1336],
  9: [852, 1477],
  C: [852, 1633],
  "*": [941, 1209],
  0: [941, 1336],
  "#": [941, 1477],
  D: [941, 1633],
});
/**
 * Generate ITU-T Dual-Tone Multi-Frequency (DTMF) keypad tone sequence.
 *
 * @param {{ sequence?: string, toneMs?: number, silenceMs?: number, amplitude?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], sampleRate: number, durationSec: number }}
 */
export function generateDtmfAudio(options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const seq = String(options.sequence || "1234")
    .toUpperCase()
    .split("")
    .filter((ch) => Boolean(DTMF_FREQS[ch]));
  const symbols = seq.length > 0 ? seq : ["1"];
  const toneFrames = Math.max(
    1,
    Math.round(((options.toneMs ?? 100) / 1000) * sampleRate),
  );
  const silenceFrames = Math.max(
    0,
    Math.round(((options.silenceMs ?? 100) / 1000) * sampleRate),
  );
  const amplitude = Math.max(0, Math.min(1, Number(options.amplitude ?? 0.7)));
  const totalFrames =
    symbols.length * toneFrames +
    Math.max(0, symbols.length - 1) * silenceFrames;
  const pcm = new Float32Array(totalFrames);
  const rampFrames = Math.min(
    Math.floor(toneFrames / 4),
    Math.round(0.002 * sampleRate),
  );

  let cursor = 0;
  for (let s = 0; s < symbols.length; s++) {
    const [fLow, fHigh] = DTMF_FREQS[symbols[s]];
    for (let i = 0; i < toneFrames; i++) {
      let env = 1.0;
      if (rampFrames > 0) {
        if (i < rampFrames)
          env = 0.5 - 0.5 * Math.cos((Math.PI * i) / rampFrames);
        else if (i >= toneFrames - rampFrames) {
          env =
            0.5 - 0.5 * Math.cos((Math.PI * (toneFrames - 1 - i)) / rampFrames);
        }
      }
      const t = i / sampleRate;
      const sample =
        0.5 *
        (Math.sin(2 * Math.PI * fLow * t) + Math.sin(2 * Math.PI * fHigh * t));
      pcm[cursor++] = amplitude * env * sample;
    }
    if (s < symbols.length - 1) {
      cursor += silenceFrames;
    }
  }

  return {
    channels: [pcm],
    sampleRate,
    durationSec: totalFrames / sampleRate,
  };
}
