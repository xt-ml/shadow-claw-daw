/** @import { SignatureMapEntry, TimeSignature } from "../../types.js" */

import { PPQN } from "../../shadow-claw-daw/ppqn.js";
import { barPulses } from "../../shadow-claw-daw/bar-pulses.js";
import { computeProjectTotalPulses } from "../../shadow-claw-daw/compute-project-total-pulses.js";
import { getBarTimeline } from "../../shadow-claw-daw/get-bar-timeline.js";

/**
 * Options for computing a snapped timeline seek position in PPQN pulses.
 *
 * @typedef {object} TimelineSeekPpqnOptions
 * @property {number} clientX
 * @property {{ left: number, width: number } | DOMRect | null | undefined} rect
 * @property {number} [lengthBars=1]
 * @property {"bar" | "beat" | "off" | string} [snapMode="beat"]
 * @property {TimeSignature} [signature=[4, 4]]
 * @property {number | null} [totalPulses=null]
 * @property {SignatureMapEntry[] | null} [signatureMap=null]
 */

/**
 * Converts a pointer X coordinate on the timeline ruler into a clamped, optionally snapped PPQN position.
 *
 * @param {TimelineSeekPpqnOptions} options
 * @returns {number} Target position in PPQN pulses
 */
export function calculateTimelineSeekPpqn({
  clientX,
  rect,
  lengthBars = 1,
  snapMode = "beat",
  signature = [4, 4],
  totalPulses = null,
  signatureMap = null,
}) {
  const sig = /** @type {TimeSignature} */ (
    Array.isArray(signature) ? signature : [4, 4]
  );
  const defaultBarPulses = barPulses(sig);
  const beatPulses = Math.round((PPQN.Whole || 3840) / (sig[1] || 4));
  const computedTotalPulses =
    typeof totalPulses === "number" && totalPulses > 0
      ? totalPulses
      : Array.isArray(signatureMap) && signatureMap.length > 0
        ? computeProjectTotalPulses({
            lengthBars,
            signature: sig,
            signatureMap,
          })
        : Math.max(1, (lengthBars || 1) * defaultBarPulses);
  if (!rect || !rect.width) return 0;

  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  let target = ratio * computedTotalPulses;

  if (snapMode === "bar") {
    if (Array.isArray(signatureMap) && signatureMap.length > 0) {
      const timeline = getBarTimeline({
        lengthBars: Math.max(1, lengthBars || 1),
        signature: sig,
        signatureMap,
      });
      let bestStart = 0;
      let bestDist = Infinity;
      for (const bInfo of timeline) {
        const d = Math.abs(target - bInfo.startPulse);
        if (d < bestDist) {
          bestDist = d;
          bestStart = bInfo.startPulse;
        }
      }
      target = bestStart;
    } else {
      target = Math.round(target / defaultBarPulses) * defaultBarPulses;
    }
  } else if (snapMode === "beat") {
    target = Math.round(target / beatPulses) * beatPulses;
  } else {
    target = Math.round(target);
  }

  return Math.max(0, Math.min(computedTotalPulses - 1, target));
}
