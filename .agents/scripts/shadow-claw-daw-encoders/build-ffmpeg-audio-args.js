import { normalizeAudioExportFormat } from "./normalize-audio-export-format.js";

/**
 * Build FFmpeg CLI arguments for transcoding an input WAV into a target audio format.
 *
 * @param {object} [options]
 * @param {string} [options.inputFile="input.wav"]
 * @param {string} [options.outputFile="output.mp3"]
 * @param {string} [options.format="mp3"]
 * @param {number} [options.bitrateKbps=192]
 * @param {number} [options.sampleRate=44100]
 * @param {number} [options.channels=2]
 * @returns {string[]}
 */
export function buildFfmpegAudioArgs({
  inputFile = "input.wav",
  outputFile = "output.mp3",
  format = "mp3",
  bitrateKbps = 192,
  sampleRate = 44100,
  channels = 2,
} = {}) {
  const fmt = normalizeAudioExportFormat(format);
  const safeBitrate = Math.max(
    64,
    Math.min(320, Math.round(Number(bitrateKbps) || 192)),
  );
  const safeChannels = Math.max(
    1,
    Math.min(2, Math.round(Number(channels) || 2)),
  );
  const baseArgs = ["-y", "-i", inputFile, "-vn", "-ac", String(safeChannels)];

  if (fmt === "mp3") {
    return [
      ...baseArgs,
      "-c:a",
      "libmp3lame",
      "-b:a",
      `${safeBitrate}k`,
      outputFile,
    ];
  }
  if (fmt === "ogg") {
    return [
      ...baseArgs,
      "-c:a",
      "libvorbis",
      "-b:a",
      `${safeBitrate}k`,
      outputFile,
    ];
  }
  if (fmt === "opus") {
    return [
      ...baseArgs,
      "-ar",
      "48000",
      "-c:a",
      "libopus",
      "-b:a",
      `${safeBitrate}k`,
      outputFile,
    ];
  }
  if (fmt === "flac") {
    return [
      ...baseArgs,
      "-ar",
      String(Math.max(8000, Math.round(Number(sampleRate) || 44100))),
      "-c:a",
      "flac",
      outputFile,
    ];
  }
  if (fmt === "m4a") {
    return [
      ...baseArgs,
      "-c:a",
      "aac",
      "-b:a",
      `${safeBitrate}k`,
      "-movflags",
      "+faststart",
      outputFile,
    ];
  }

  return [...baseArgs, "-c:a", "pcm_s16le", outputFile];
}
