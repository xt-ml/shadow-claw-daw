/** @import { AudioExportFormat } from "../types.js" */
import { AUDIO_EXPORT_FORMATS } from "./audio-export-formats.js";

/**
 * Normalize an audio export format string into one of AUDIO_EXPORT_FORMATS.
 *
 * @param {string | null | undefined} raw
 * @returns {AudioExportFormat}
 */
export function normalizeAudioExportFormat(raw) {
  const fmt = String(raw || "")
    .trim()
    .toLowerCase();
  if (fmt === "aac" || fmt === "mp4") return "m4a";
  if (AUDIO_EXPORT_FORMATS.includes(/** @type {AudioExportFormat} */ (fmt))) {
    return /** @type {AudioExportFormat} */ (fmt);
  }
  return "wav";
}
