/** @import { DawAudioClip } from "../../types.js" */

import { PPQN } from "../../shadow-claw-daw/ppqn.js";

/**
 * Options for computing wave editor playhead state.
 *
 * @typedef {object} ComputeWavePlayheadOptions
 * @property {boolean} [playing=false]
 * @property {number} [positionPpqn=0]
 * @property {DawAudioClip | null} [clip=null]
 * @property {number} [bpm=120]
 * @property {number} [viewStartSec=0]
 * @property {number} [viewEndSec=1]
 */

/**
 * Compute wave editor playback cursor visibility and horizontal percentage inside the visible viewport.
 *
 * @param {ComputeWavePlayheadOptions} [options={}]
 * @returns {{ visible: boolean, leftPct: number, clipTimeSec: number }}
 */
export function computeWavePlayheadState({
  playing = false,
  positionPpqn = 0,
  clip = null,
  bpm = 120,
  viewStartSec = 0,
  viewEndSec = 1,
} = {}) {
  if (!playing || !clip) {
    return { visible: false, leftPct: 0, clipTimeSec: 0 };
  }
  const playheadBeat = (Number(positionPpqn) || 0) / PPQN.Quarter;
  const clipStartBeat = Number(clip.time) || 0;
  const clipDurBeats = Math.max(0, Number(clip.duration) || 0);
  const clipEndBeat = clipStartBeat + clipDurBeats;
  const bpmSafe = Math.max(1, Number(bpm) || 120);
  const clipTimeSec = ((playheadBeat - clipStartBeat) * 60) / bpmSafe;

  const visible =
    playheadBeat >= clipStartBeat &&
    playheadBeat <= clipEndBeat &&
    clipTimeSec >= viewStartSec &&
    clipTimeSec <= viewEndSec;

  if (!visible) {
    return {
      visible: false,
      leftPct: 0,
      clipTimeSec: Number(clipTimeSec.toFixed(6)),
    };
  }

  const span = Math.max(0.001, viewEndSec - viewStartSec);
  const leftPct = Math.max(
    0,
    Math.min(100, ((clipTimeSec - viewStartSec) / span) * 100),
  );
  return {
    visible: true,
    leftPct: Number(leftPct.toFixed(4)),
    clipTimeSec: Number(clipTimeSec.toFixed(6)),
  };
}
