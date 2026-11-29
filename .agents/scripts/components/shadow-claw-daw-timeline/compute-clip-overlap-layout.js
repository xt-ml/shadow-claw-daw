/**
 * Computes non-overlapping lane rows for clips on a timeline track.
 * Used to arrange multiple takes or overlapping clips without visual masking.
 *
 * @param {Array<{ id?: string, name?: string, time?: number, duration?: number }>} clips
 * @returns {Array<{ clip: any, rowIndex: number, rowCount: number }>}
 */
export function computeClipOverlapLayout(clips = []) {
  if (!Array.isArray(clips) || clips.length === 0) return [];

  const items = clips.map((clip, origIndex) => ({
    clip,
    origIndex,
    start: Number(clip.time || 0),
    end: Number(clip.time || 0) + Number(clip.duration || 4),
    rowIndex: 0,
    rowCount: 1,
  }));

  // Sort by start time ascending, then longer duration first
  items.sort((a, b) => a.start - b.start || b.end - a.end);

  const laneEndTimes = [];
  for (const item of items) {
    let placed = false;
    for (let r = 0; r < laneEndTimes.length; r++) {
      if (laneEndTimes[r] <= item.start) {
        item.rowIndex = r;
        laneEndTimes[r] = item.end;
        placed = true;
        break;
      }
    }
    if (!placed) {
      item.rowIndex = laneEndTimes.length;
      laneEndTimes.push(item.end);
    }
  }

  // Calculate local maximum overlapping row count for each clip
  for (const item of items) {
    const overlapping = items.filter(
      (other) => item.start < other.end && item.end > other.start,
    );
    const maxRowInCluster = Math.max(...overlapping.map((o) => o.rowIndex));
    item.rowCount = maxRowInCluster + 1;
  }

  // Restore original ordering
  items.sort((a, b) => a.origIndex - b.origIndex);

  return items.map(({ clip, rowIndex, rowCount }) => ({
    clip,
    rowIndex,
    rowCount,
  }));
}
