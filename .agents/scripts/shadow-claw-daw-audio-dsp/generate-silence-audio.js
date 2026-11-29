/**
 * Generate pure silence PCM buffer.
 * @param {{ durationSec?: number, sampleRate?: number, channels?: number }} [options]
 * @returns {{ channels: Float32Array[], sampleRate: number, durationSec: number }}
 */
export function generateSilenceAudio(options = {}) {
  const sampleRate = Math.max(8000, Number(options.sampleRate ?? 44100));
  const durationSec = Math.max(0.01, Number(options.durationSec ?? 1.0));
  const numChannels = Math.max(
    1,
    Math.min(2, Math.round(options.channels ?? 1)),
  );
  const numFrames = Math.max(1, Math.round(durationSec * sampleRate));
  const channels = Array.from(
    { length: numChannels },
    () => new Float32Array(numFrames),
  );
  return { channels, sampleRate, durationSec: numFrames / sampleRate };
}
