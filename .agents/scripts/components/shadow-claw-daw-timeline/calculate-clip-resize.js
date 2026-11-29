/**
 * Calculates updated clip time, duration, and audio sample offset when trimming/resizing edges.
 * Supports magnetic snapping to beats/bars within a pixel threshold, while allowing
 * free, continuous duration and start trimming at any point.
 *
 * @param {Object} options
 * @param {number} options.startTime - Clip start beat
 * @param {number} options.startDuration - Initial clip duration in beats
 * @param {number} [options.startOffset=0] - Initial audio playback offset in seconds
 * @param {number} options.deltaX - Horizontal movement in pixels
 * @param {number} options.laneWidth - Lane width in pixels
 * @param {number} options.totalBeats - Total project beats
 * @param {"left"|"right"} [options.edge="right"] - Which handle is being dragged
 * @param {number} [options.bpm=120] - Tempo in beats per minute
 * @param {number} [options.snap=1] - Snap division in beats
 * @param {"magnetic"|"grid"|"none"|"off"} [options.snapMode="magnetic"] - Snapping mode
 * @param {number} [options.snapThresholdPx=10] - Magnetic snap window in pixels
 * @param {boolean} [options.shiftKey=false] - Free trimming bypass when true
 * @returns {{ time: number, duration: number, offset: number }}
 */
export function calculateClipResize({
  startTime = 0,
  startDuration = 4,
  startOffset = 0,
  deltaX = 0,
  laneWidth = 400,
  totalBeats = 16,
  edge = "right",
  bpm = 120,
  snap = 1,
  snapMode = "magnetic",
  snapThresholdPx = 10,
  shiftKey = false,
}) {
  if (laneWidth <= 0 || totalBeats <= 0) {
    return { time: startTime, duration: startDuration, offset: startOffset };
  }
  const pixelsPerBeat = laneWidth / totalBeats;
  const deltaBeats = deltaX / pixelsPerBeat;
  const isSnapOff =
    shiftKey || snapMode === "none" || snapMode === "off" || snap <= 0;

  if (edge === "right") {
    const maxDur = Math.max(0.25, totalBeats - startTime);
    const baseDuration = Math.min(startDuration, maxDur);
    const rawDur = baseDuration + deltaBeats;

    let targetDur = rawDur;
    if (!isSnapOff) {
      if (snapMode === "grid") {
        targetDur = Math.round(rawDur / snap) * snap;
      } else {
        const rawEndBeat = startTime + rawDur;
        const nearestEndBeat = Math.round(rawEndBeat / snap) * snap;
        const distPx = Math.abs(rawEndBeat - nearestEndBeat) * pixelsPerBeat;
        if (distPx <= snapThresholdPx) {
          targetDur = nearestEndBeat - startTime;
        }
      }
    }

    const clampedDur = Math.max(0.25, Math.min(maxDur, targetDur));
    return {
      time: startTime,
      duration: Number(clampedDur.toFixed(3)),
      offset: startOffset,
    };
  }

  // Left edge trim:
  // Moving right delays start time, shortens duration, and advances sample offset.
  let targetDelta = deltaBeats;
  if (!isSnapOff) {
    if (snapMode === "grid") {
      targetDelta = Math.round(deltaBeats / snap) * snap;
    } else {
      const rawTime = startTime + deltaBeats;
      const nearestTime = Math.round(rawTime / snap) * snap;
      const distPx = Math.abs(rawTime - nearestTime) * pixelsPerBeat;
      if (distPx <= snapThresholdPx) {
        targetDelta = nearestTime - startTime;
      }
    }
  }

  const maxDelta = startDuration - 0.25;
  const minDelta = -startTime;
  const clampedDelta = Math.max(minDelta, Math.min(maxDelta, targetDelta));

  const newTime = Math.max(0, startTime + clampedDelta);
  const newDuration = Math.max(0.25, startDuration - clampedDelta);
  const secondsPerBeat = 60 / Math.max(20, bpm);
  const newOffset = Math.max(0, startOffset + clampedDelta * secondsPerBeat);

  return {
    time: Number(newTime.toFixed(3)),
    duration: Number(newDuration.toFixed(3)),
    offset: Number(newOffset.toFixed(3)),
  };
}
