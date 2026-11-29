/** @import { FileClassification } from "../types.js" */

/**
 * Classifies a filename by extension to determine its DAW format and role.
 *
 * @param {string} filename
 * @returns {FileClassification}
 */
export function classifyFile(filename) {
  const lower = String(filename || "").toLowerCase();
  let format = "other";
  let isProject = false;
  let isAudio = false;

  if (lower.endsWith(".shadow-claw-daw.json") || lower.endsWith(".json")) {
    format = "scdaw-json";
    isProject = true;
  } else if (lower.endsWith(".dawproject")) {
    format = "dawproject";
    isProject = true;
  } else if (lower.endsWith(".mid") || lower.endsWith(".midi")) {
    format = "midi";
    isProject = true;
  } else if (lower.endsWith(".wav") || lower.endsWith(".wave")) {
    format = "wav";
    isAudio = true;
  } else if (lower.endsWith(".zip")) {
    format = lower.includes("stems") ? "stems" : "zip";
  }

  return { format, isProject, isAudio };
}
