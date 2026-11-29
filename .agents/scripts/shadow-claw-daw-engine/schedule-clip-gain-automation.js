/** @import { DawAudioClip } from "../types.js" */
import { evaluateClipGainEnvelope } from "../shadow-claw-daw/evaluate-clip-gain-envelope.js";

/**
 * Schedules gain fades and gain envelope automation onto a Web Audio GainNode's AudioParam.
 *
 * @param {AudioParam | null | undefined} gainParam - Target AudioParam (e.g., gainNode.gain)
 * @param {(DawAudioClip & { muted?: boolean }) | null | undefined} clip - Audio clip descriptor
 * @param {number} startSec - AudioContext start time in seconds
 * @param {number} durSec - Scheduled playback slice duration in seconds
 * @param {number} [steps=64] - Number of curve interpolation steps
 * @param {number} [sliceStartSec=0] - Offset into the clip's envelope in seconds
 * @param {number} [fullDurSec=durSec] - Total clip duration in seconds for envelope evaluation
 * @returns {void}
 */
export function scheduleClipGainAutomation(
  gainParam,
  clip,
  startSec,
  durSec,
  steps = 64,
  sliceStartSec = 0,
  fullDurSec = durSec,
) {
  if (!gainParam || !clip) return;
  if (clip.muted) {
    gainParam.setValueAtTime(0, startSec);
    return;
  }
  const hasFades =
    (Number(clip.fadeIn) || 0) > 0 || (Number(clip.fadeOut) || 0) > 0;
  const hasEnvelope =
    Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0;

  if ((!hasFades && !hasEnvelope) || !Number.isFinite(durSec) || durSec <= 0) {
    gainParam.setValueAtTime(clip.gain ?? 1.0, startSec);
    return;
  }

  const evalDur =
    Number.isFinite(fullDurSec) && fullDurSec > 0
      ? fullDurSec
      : sliceStartSec + durSec;
  const count = Math.max(2, steps);
  const curve = new Float32Array(count + 1);
  for (let i = 0; i <= count; i++) {
    const rel = (i / count) * durSec;
    curve[i] = evaluateClipGainEnvelope(clip, sliceStartSec + rel, evalDur);
  }

  if (typeof gainParam.setValueCurveAtTime === "function") {
    gainParam.setValueCurveAtTime(curve, startSec, durSec);
  } else {
    gainParam.setValueAtTime(curve[0], startSec);
    for (let i = 1; i <= count; i++) {
      gainParam.linearRampToValueAtTime(
        curve[i],
        startSec + (i / count) * durSec,
      );
    }
  }
}
