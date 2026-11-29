/** @import { DawNote } from "../../types.js" */

import { MAX_PITCH } from "./max-pitch.js";
import { MIN_PITCH } from "./min-pitch.js";

/**
 * @typedef {object} EditorScrollPositionOptions
 * @property {number | null} [currentScrollTop]
 * @property {DawNote[]} [notes]
 * @property {number} [rowHeight]
 * @property {number} [viewportHeight]
 * @property {number} [minPitch]
 * @property {number} [maxPitch]
 */

/**
 * Preserves an existing vertical scroll offset or centers the piano roll around the track's notes.
 *
 * @param {EditorScrollPositionOptions} [options]
 * @returns {number}
 */
export function resolveEditorScrollPosition({
  currentScrollTop = null,
  notes = [],
  rowHeight = 22,
  viewportHeight = 340,
  minPitch = MIN_PITCH,
  maxPitch = MAX_PITCH,
} = {}) {
  if (
    currentScrollTop !== null &&
    currentScrollTop !== undefined &&
    !Number.isNaN(currentScrollTop)
  ) {
    return Math.max(0, currentScrollTop);
  }

  // If there are notes, center the viewport around the average note pitch; otherwise C4 (60)
  const pitches = Array.isArray(notes)
    ? notes.map((n) => n.pitch).filter((p) => typeof p === "number")
    : [];
  const targetPitch =
    pitches.length > 0
      ? Math.round(pitches.reduce((a, b) => a + b, 0) / pitches.length)
      : 60;
  const clampedPitch = Math.max(minPitch, Math.min(maxPitch, targetPitch));
  const row = maxPitch - clampedPitch;
  const targetY = row * rowHeight;
  const centered =
    targetY - Math.floor(viewportHeight / 2) + Math.floor(rowHeight / 2);
  return Math.max(0, centered);
}
