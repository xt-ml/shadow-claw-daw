/** @import { DawAudioClip } from "../types.js" */
import { evaluateGainPointsAt } from "./evaluate-gain-points-at.js";
import { normalizeFadeType } from "./normalize-fade-type.js";

/**
 * Evaluates a normalized `[0, 1]` fade curve value for the given fade shape.
 *
 * @param {number} u
 * @param {string} [type="linear"]
 * @returns {number}
 */
function evaluateFadeCurve(u, type = "linear") {
  const t = Math.max(0, Math.min(1, u));
  if (type === "logarithmic") {
    return Math.sin(t * Math.PI * 0.5);
  }
  if (type === "scurve") {
    return 0.5 - 0.5 * Math.cos(t * Math.PI);
  }
  return t;
}

/**
 * Evaluates the composite gain multiplier for an audio clip at `relSec` seconds,
 * combining clip gain, fade-in/fade-out curves, and any breakpoint gain envelope.
 *
 * @param {(Partial<DawAudioClip> & { muted?: boolean }) | null | undefined} clip
 * @param {number} relSec
 * @param {number} clipDurSec
 * @returns {number}
 */
export function evaluateClipGainEnvelope(clip, relSec, clipDurSec) {
  if (!clip || clip.muted) return 0;
  const baseGain = Math.max(0, Math.min(2, Number(clip.gain ?? 1.0)));
  if (!Number.isFinite(clipDurSec) || clipDurSec <= 0) {
    return baseGain;
  }
  const t = Math.max(0, Math.min(clipDurSec, Number(relSec) || 0));

  let fadeIn = Math.max(0, Number(clip.fadeIn) || 0);
  let fadeOut = Math.max(0, Number(clip.fadeOut) || 0);
  if (fadeIn + fadeOut > clipDurSec) {
    const scale = clipDurSec / (fadeIn + fadeOut);
    fadeIn *= scale;
    fadeOut *= scale;
  }

  let gain = baseGain;
  if (fadeIn > 0 && t < fadeIn) {
    gain *= evaluateFadeCurve(t / fadeIn, normalizeFadeType(clip.fadeInType));
  }
  if (fadeOut > 0 && t > clipDurSec - fadeOut) {
    gain *= evaluateFadeCurve(
      (clipDurSec - t) / fadeOut,
      normalizeFadeType(clip.fadeOutType),
    );
  }

  if (Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0) {
    gain *= evaluateGainPointsAt(clip.gainEnvelope, t);
  }

  return Math.max(0, Math.min(4, gain));
}
