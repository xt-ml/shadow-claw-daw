/**
 * Pinned CDN URLs for FFmpeg WASM ESM loader, worker, and core assets.
 *
 * @type {{
 *   ffmpeg: string,
 *   ffmpegWorker: string,
 *   ffmpegCoreJs: string,
 *   ffmpegCoreWasm: string
 * }}
 */
export const FFMPEG_CDN_URLS = {
  ffmpeg:
    "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js",
  ffmpegWorker:
    "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/worker.js",
  ffmpegCoreJs:
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js",
  ffmpegCoreWasm:
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.wasm",
};
