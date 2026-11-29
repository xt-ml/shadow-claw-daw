import { classifyFile } from "./classify-file.js";

/**
 * Returns a display emoji icon suitable for the given filename.
 *
 * @param {string} filename
 * @returns {string}
 */
export function getFileIcon(filename) {
  const { format, isAudio } = classifyFile(filename);
  if (format === "scdaw-json") return "📄";
  if (format === "dawproject") return "📦";
  if (format === "midi") return "🎼";
  if (isAudio) return "🎵";
  if (format === "stems") return "🗂️";
  return "📁";
}
