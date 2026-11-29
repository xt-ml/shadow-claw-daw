/** @import { ClipFadeDragOptions } from "../types.js" */

/**
 * Calculates clamped fade-in or fade-out duration in seconds when dragging a clip fade handle.
 *
 * @param {ClipFadeDragOptions} options
 * @returns {number} Clamped fade duration in seconds
 */
export function calculateClipFadeHandleDrag({
  edge = "fade-in",
  deltaX = 0,
  clipWidthPx = 200,
  clipDurSec = 4,
  currentFadeSec = 0,
  otherFadeSec = 0,
  shiftKey = false,
}) {
  const width = Math.max(1, Number(clipWidthPx) || 200);
  const dur = Math.max(0, Number(clipDurSec) || 0);
  const maxFade = Math.max(0, dur - Math.max(0, Number(otherFadeSec) || 0));
  const deltaSec = (Number(deltaX) / width) * dur;
  const raw =
    edge === "fade-out"
      ? Number(currentFadeSec || 0) - deltaSec
      : Number(currentFadeSec || 0) + deltaSec;
  const clamped = Math.max(0, Math.min(maxFade, raw));
  const precision = shiftKey ? 100 : 20;
  return Math.round(clamped * precision) / precision;
}
