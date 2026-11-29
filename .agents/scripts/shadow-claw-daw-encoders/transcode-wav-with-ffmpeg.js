/** @import { AudioExportFormat, FfmpegInstanceLike } from "../types.js" */
import { buildFfmpegAudioArgs } from "./build-ffmpeg-audio-args.js";
import { loadFfmpegInstance } from "./load-ffmpeg-instance.js";
import { normalizeAudioExportFormat } from "./normalize-audio-export-format.js";
import { toUint8Array } from "./to-uint8-array.js";

/**
 * @typedef {FfmpegInstanceLike & {
 *   off?: (event: string, handler: (...args: any[]) => void) => void
 * }} FfmpegRuntimeInstance
 */

/** @type {Record<AudioExportFormat, string>} */
const FORMAT_MIME_MAP = {
  wav: "audio/wav",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  opus: "audio/opus",
  flac: "audio/flac",
  m4a: "audio/mp4",
};

/** @type {Promise<FfmpegInstanceLike> | null} */
let cachedFfmpegPromise = null;

/**
 * Lazily loads and caches the shared FFmpeg instance promise.
 *
 * @returns {Promise<FfmpegInstanceLike>}
 */
function defaultFfmpegLoader() {
  if (!cachedFfmpegPromise) {
    cachedFfmpegPromise = loadFfmpegInstance().catch((err) => {
      cachedFfmpegPromise = null;
      throw err;
    });
  }
  return cachedFfmpegPromise;
}

/**
 * Transcode a WAV ArrayBuffer/Uint8Array into the requested audio format via lazy FFmpeg WASM.
 * Returns native WAV directly without loading FFmpeg when `format === "wav"`.
 *
 * @param {Uint8Array | ArrayBuffer | ArrayBufferView} wavBytesOrBuffer
 * @param {object} [options]
 * @param {string} [options.format="mp3"]
 * @param {number} [options.bitrateKbps=192]
 * @param {number} [options.sampleRate=44100]
 * @param {number} [options.channels=2]
 * @param {((progress: number, message: string) => void) | null} [options.onProgress=null]
 * @param {(() => Promise<FfmpegInstanceLike>) | null} [options.ffmpegLoader=null]
 * @returns {Promise<{
 *   bytes: Uint8Array,
 *   format: AudioExportFormat,
 *   mimeType: string,
 *   extension: AudioExportFormat,
 *   engineUsed: "native" | "ffmpeg-wasm"
 * }>}
 */
export async function transcodeWavWithFfmpeg(
  wavBytesOrBuffer,
  {
    format = "mp3",
    bitrateKbps = 192,
    sampleRate = 44100,
    channels = 2,
    onProgress = null,
    ffmpegLoader = null,
  } = {},
) {
  const fmt = normalizeAudioExportFormat(format);
  const inputBytes = toUint8Array(wavBytesOrBuffer);

  if (fmt === "wav") {
    onProgress?.(1, "WAV Ready");
    return {
      bytes: inputBytes,
      format: "wav",
      mimeType: FORMAT_MIME_MAP.wav,
      extension: "wav",
      engineUsed: "native",
    };
  }

  onProgress?.(0.1, "Loading FFmpeg WASM...");
  /** @type {FfmpegRuntimeInstance} */
  const ffmpeg = await (ffmpegLoader || defaultFfmpegLoader)();
  const inputFile = "input.wav";
  const outputFile = `output.${fmt}`;
  /** @type {string[]} */
  const logTail = [];
  /** @param {{ message?: string }} [event] */
  const onLog = ({ message } = {}) => {
    if (message) {
      logTail.push(String(message));
      if (logTail.length > 8) logTail.shift();
    }
  };
  if (typeof ffmpeg.on === "function") {
    ffmpeg.on("log", onLog);
  }

  try {
    onProgress?.(0.35, `Preparing ${fmt.toUpperCase()} export...`);
    await ffmpeg.writeFile(inputFile, inputBytes);
    const args = buildFfmpegAudioArgs({
      inputFile,
      outputFile,
      format: fmt,
      bitrateKbps,
      sampleRate,
      channels,
    });
    onProgress?.(0.55, `Encoding ${fmt.toUpperCase()}...`);
    const exitCode = await ffmpeg.exec(args);
    if (typeof exitCode === "number" && exitCode !== 0) {
      throw new Error(
        `FFmpeg failed with exit code ${exitCode}${logTail.length ? `: ${logTail.slice(-4).join(" | ")}` : ""}`,
      );
    }
    const data = await ffmpeg.readFile(outputFile);
    onProgress?.(1, "Complete");
    return {
      bytes: toUint8Array(data),
      format: fmt,
      mimeType: FORMAT_MIME_MAP[fmt] || "application/octet-stream",
      extension: fmt,
      engineUsed: "ffmpeg-wasm",
    };
  } finally {
    ffmpeg.off?.("log", onLog);
    if (typeof ffmpeg.deleteFile === "function") {
      for (const f of [inputFile, outputFile]) {
        try {
          await ffmpeg.deleteFile(f);
        } catch (_) {}
      }
    }
  }
}
