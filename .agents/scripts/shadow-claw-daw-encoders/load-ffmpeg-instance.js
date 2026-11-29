/** @import { FfmpegInstanceLike } from "../types.js" */
import { FFMPEG_CDN_URLS } from "./ffmpeg-cdn-urls.js";
import { createModuleWorkerBlobUrl } from "./create-module-worker-blob-url.js";

/**
 * Loads and initializes an FFmpeg WASM instance from ESM CDN URLs.
 *
 * @param {object} [options]
 * @param {typeof FFMPEG_CDN_URLS} [options.urls=FFMPEG_CDN_URLS]
 * @param {(url: string) => Promise<{ FFmpeg: new () => FfmpegInstanceLike }>} [options.importFfmpeg]
 * @param {(workerModuleUrl: string) => string} [options.createWorkerBlobUrl=createModuleWorkerBlobUrl]
 * @param {(url: string) => void} [options.revokeBlobUrl]
 * @returns {Promise<FfmpegInstanceLike>}
 */
export async function loadFfmpegInstance({
  urls = FFMPEG_CDN_URLS,
  importFfmpeg = (url) => import(/* @vite-ignore */ url),
  createWorkerBlobUrl = createModuleWorkerBlobUrl,
  revokeBlobUrl = (url) => {
    try {
      URL.revokeObjectURL(url);
    } catch (_) {}
  },
} = {}) {
  const { FFmpeg } = await importFfmpeg(urls.ffmpeg);
  const ffmpeg = new FFmpeg();
  const classWorkerURL = createWorkerBlobUrl(urls.ffmpegWorker);
  try {
    await ffmpeg.load?.({
      classWorkerURL,
      coreURL: urls.ffmpegCoreJs,
      wasmURL: urls.ffmpegCoreWasm,
    });
  } finally {
    revokeBlobUrl(classWorkerURL);
  }
  return ffmpeg;
}
