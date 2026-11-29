/**
 * Generate Tone or Frequency-Sweep Chirp PCM buffer.
 * @param {{ waveform?: "sine"|"square"|"sawtooth"|"triangle"|"chirp", frequency?: number, endFrequency?: number, durationSec?: number, amplitude?: number, sampleRate?: number }} [options]
 * @returns {{ channels: Float32Array[], sampleRate: number, durationSec: number }}
 */
export function generateToneAudio(options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const durationSec = Math.max(0.01, Number(options.durationSec ?? 1.0));
  const amplitude = Math.max(0, Math.min(1, Number(options.amplitude ?? 0.8)));
  const waveform = String(options.waveform || "sine").toLowerCase();
  const f0 = Math.max(1, Number(options.frequency ?? 440));
  const f1 = Math.max(
    1,
    Number(options.endFrequency ?? (waveform === "chirp" ? f0 * 2 : f0)),
  );
  const numFrames = Math.max(1, Math.round(durationSec * sampleRate));
  const pcm = new Float32Array(numFrames);

  let phase = 0;
  for (let i = 0; i < numFrames; i++) {
    const frac = numFrames > 1 ? i / (numFrames - 1) : 0;
    const freq = f0 + (f1 - f0) * frac;
    const p = phase - Math.floor(phase);
    let val = 0;
    if (waveform === "square") {
      val = p < 0.5 ? 1 : -1;
    } else if (waveform === "sawtooth") {
      val = 2 * p - 1;
    } else if (waveform === "triangle") {
      val = 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
    } else {
      val = Math.sin(2 * Math.PI * p);
    }
    pcm[i] = amplitude * val;
    phase += freq / sampleRate;
  }

  return { channels: [pcm], sampleRate, durationSec: numFrames / sampleRate };
}
