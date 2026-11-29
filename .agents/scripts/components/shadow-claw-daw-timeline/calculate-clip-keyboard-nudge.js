/**
 * Computes move or resize delta from keyboard arrow keys.
 *
 * @param {Object} options
 * @param {number} options.currentBeat
 * @param {number} options.currentDuration
 * @param {string} options.key - Keyboard event key
 * @param {boolean} [options.shiftKey=false] - Fine resolution (0.25 beat)
 * @param {boolean} [options.altKey=false] - Resize mode instead of move
 * @param {number} [options.totalBeats=16]
 * @returns {{ action: "move"|"resize", time?: number, duration?: number } | null}
 */
export function calculateClipKeyboardNudge({
  currentBeat = 0,
  currentDuration = 4,
  key,
  shiftKey = false,
  altKey = false,
  totalBeats = 16,
}) {
  const step = shiftKey ? 0.25 : 1;

  if (key === "Home") {
    return { action: "move", time: 0 };
  }
  if (key === "End") {
    return { action: "move", time: Math.max(0, totalBeats - currentDuration) };
  }

  if (altKey) {
    if (key === "ArrowRight") {
      const maxDur = Math.max(0.25, totalBeats - currentBeat);
      const nextDur = Math.min(maxDur, currentDuration + step);
      return { action: "resize", duration: Number(nextDur.toFixed(3)) };
    }
    if (key === "ArrowLeft") {
      const maxDur = Math.max(0.25, totalBeats - currentBeat);
      const baseDur = Math.min(currentDuration, maxDur);
      const nextDur = Math.max(0.25, baseDur - step);
      return { action: "resize", duration: Number(nextDur.toFixed(3)) };
    }
    return null;
  }

  if (key === "ArrowRight") {
    const maxTime = Math.max(0, totalBeats - 0.25);
    const nextTime = Math.min(maxTime, currentBeat + step);
    return { action: "move", time: Number(nextTime.toFixed(3)) };
  }
  if (key === "ArrowLeft") {
    const nextTime = Math.max(0, currentBeat - step);
    return { action: "move", time: Number(nextTime.toFixed(3)) };
  }

  return null;
}
