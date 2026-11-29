/** @import { DawAudioClip } from "../types.js" */

/**
 * Compute non-destructive playbackRate and detune (in cents) for an audio clip.
 *
 * @param {Partial<DawAudioClip> & { stretchToMatchTempo?: boolean, sourceBpm?: number }} [clip={}]
 * @param {number} [projectBpm=120]
 * @returns {{ playbackRate: number, detuneCents: number }}
 */
export function computeClipPlaybackParams(clip = {}, projectBpm = 120) {
  const baseSpeed =
    clip?.speed !== undefined && Number.isFinite(Number(clip.speed))
      ? Math.max(0.25, Math.min(4.0, Number(clip.speed)))
      : 1.0;
  let rate = baseSpeed;
  if (clip?.stretchToMatchTempo && Number(clip?.sourceBpm) > 0) {
    const ratio = Number(projectBpm || 120) / Number(clip.sourceBpm);
    if (Number.isFinite(ratio) && ratio > 0) {
      rate *= ratio;
    }
  }
  const playbackRate = Math.max(0.25, Math.min(4.0, Number(rate.toFixed(6))));
  const rawPitch =
    clip?.pitch !== undefined && Number.isFinite(Number(clip.pitch))
      ? Number(clip.pitch)
      : 0;
  const clampedSemitones = Math.max(-24, Math.min(24, rawPitch));
  const detuneCents = Math.max(
    -2400,
    Math.min(2400, Math.round(clampedSemitones * 100)),
  );
  return { playbackRate, detuneCents };
}
