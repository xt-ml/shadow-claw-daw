/**
 * Calculates new track index when dragging track reorder handle vertically.
 *
 * @param {Object} options
 * @param {number} options.currentIndex - Current track index (0-based)
 * @param {number} options.deltaY - Vertical pointer displacement in pixels
 * @param {number} [options.rowHeight=48] - Track row height in pixels
 * @param {number} options.totalTracks - Total number of tracks
 * @returns {number} Clamped target track index
 */
export function calculateTrackReorderIndex({
  currentIndex = 0,
  deltaY = 0,
  rowHeight = 48,
  totalTracks = 1,
}) {
  if (totalTracks <= 1 || rowHeight <= 0) return currentIndex;
  const rowsMoved = Math.round(deltaY / rowHeight);
  const targetIndex = currentIndex + rowsMoved;
  return Math.max(0, Math.min(totalTracks - 1, targetIndex));
}
