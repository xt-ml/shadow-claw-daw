/** @import { DawAudioClip, DawAudioSampleEntry } from "../../types.js" */

/**
 * Slice a sample AudioBuffer down to the active non-destructive clip window
 * `[clip.offset, clip.offset + clipDurationSec]` so trim/split edits refresh the waveform.
 *
 * @param {AudioBuffer | DawAudioSampleEntry | { sampleRate?: number, numberOfChannels?: number, length?: number, getChannelData?: (ch?: number) => Float32Array } | null | undefined} sampleBuf
 * @param {DawAudioClip | null | undefined} clip
 * @param {number} [bpm=120]
 * @returns {{ channels: Float32Array[], durationSec: number, offsetSec: number, sampleRate: number }}
 */
export function extractClipDisplayWindow(sampleBuf, clip, bpm = 120) {
  const sr = sampleBuf?.sampleRate || 44100;
  const offsetSec = Math.max(0, Number(clip?.offset) || 0);
  const bpmSafe = Math.max(1, Number(bpm) || 120);
  const clipDurSec = clip
    ? Math.max(0.01, ((Number(clip.duration) || 4) * 60) / bpmSafe)
    : 1;

  if (!sampleBuf || typeof sampleBuf.getChannelData !== "function") {
    return {
      channels: [],
      durationSec: clipDurSec,
      offsetSec,
      sampleRate: sr,
    };
  }

  const numCh = Math.max(1, sampleBuf.numberOfChannels || 1);
  const bufLen = sampleBuf.length || sampleBuf.getChannelData(0)?.length || 0;
  const startFrame = Math.max(0, Math.min(bufLen, Math.round(offsetSec * sr)));
  const rawEndFrame = Math.round((offsetSec + clipDurSec) * sr);
  const endFrame = Math.max(startFrame, Math.min(bufLen, rawEndFrame));

  const channels = Array.from({ length: numCh }, (_, i) => {
    const ch = sampleBuf.getChannelData?.(i);
    if (!ch || typeof ch.subarray !== "function") return new Float32Array(0);
    return ch.subarray(startFrame, Math.min(ch.length, endFrame));
  });

  return {
    channels,
    durationSec: clipDurSec,
    offsetSec,
    sampleRate: sr,
  };
}
