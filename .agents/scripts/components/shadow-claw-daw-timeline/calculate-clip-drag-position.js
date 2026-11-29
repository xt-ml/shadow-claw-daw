/**
 * Calculates new beat position when dragging an audio clip horizontally.
 *
 * @param {Object} options
 * @param {number} [options.startBeat=0] - Initial clip start beat
 * @param {number} [options.deltaX=0] - Horizontal pointer movement in pixels
 * @param {number} [options.laneWidth=400] - Width of the timeline lane in pixels
 * @param {number} [options.totalBeats=16] - Total musical beats in the project
 * @param {number} [options.snap=1] - Standard grid snap in beats
 * @param {"magnetic" | "grid" | "none" | "off" | string} [options.snapMode="magnetic"] - Snapping mode
 * @param {number} [options.snapThresholdPx=10] - Magnetic snap window in pixels
 * @param {boolean} [options.shiftKey=false] - When true, disables grid/magnetic snapping
 * @returns {number} Clamped and snapped beat position
 */
export function calculateClipDragPosition({
  startBeat = 0,
  deltaX = 0,
  laneWidth = 400,
  totalBeats = 16,
  snap = 1,
  snapMode = "magnetic",
  snapThresholdPx = 10,
  shiftKey = false,
}) {
  if (laneWidth <= 0 || totalBeats <= 0) return Math.max(0, startBeat);
  const pixelsPerBeat = laneWidth / totalBeats;
  const deltaBeats = deltaX / pixelsPerBeat;
  const rawBeat = startBeat + deltaBeats;
  const maxBeat = Math.max(0, totalBeats - 0.25);

  if (shiftKey || snapMode === "none" || snapMode === "off" || snap <= 0) {
    return Math.max(0, Math.min(maxBeat, Number(rawBeat.toFixed(3))));
  }

  if (snapMode === "grid") {
    const snapped = Math.round(rawBeat / snap) * snap;
    return Math.max(0, Math.min(maxBeat, Number(snapped.toFixed(3))));
  }

  // Magnetic snap to beat/grid line within threshold, otherwise continuous free positioning
  const nearestBeat = Math.round(rawBeat / snap) * snap;
  const distPx = Math.abs(rawBeat - nearestBeat) * pixelsPerBeat;
  if (distPx <= snapThresholdPx) {
    return Math.max(0, Math.min(maxBeat, Number(nearestBeat.toFixed(3))));
  }

  return Math.max(0, Math.min(maxBeat, Number(rawBeat.toFixed(3))));
}
