/**
 * Checks whether starting recording on a track at a specific beat position
 * would collide with existing audio clips and therefore warrant prompting the user.
 *
 * @param {Object} options
 * @param {{ kind?: string, audioClips?: Array<{ time?: number, duration?: number }> } | null} [options.targetTrack] - Audio track to evaluate
 * @param {number} [options.currentBeat=0] - Playhead beat position
 * @returns {boolean} True if an existing clip overlaps currentBeat
 */
export function shouldPromptRecordOptions({ targetTrack, currentBeat = 0 }) {
  if (!targetTrack || targetTrack.kind !== "audio") return false;
  if (
    !Array.isArray(targetTrack.audioClips) ||
    targetTrack.audioClips.length === 0
  )
    return false;
  return targetTrack.audioClips.some((c) => {
    const start = Number(c.time || 0);
    const end = start + Number(c.duration || 4);
    return currentBeat >= start && currentBeat < end;
  });
}
