/** @import { SignatureMapEntry, TimeSignature } from "../../types.js" */

import { PPQN } from "../../shadow-claw-daw/ppqn.js";
import { barPulses } from "../../shadow-claw-daw/bar-pulses.js";
import { getBarTimeline } from "../../shadow-claw-daw/get-bar-timeline.js";

/**
 * Computes bar/beat tick descriptors across the project timeline, accounting for meter changes.
 *
 * @param {number} [bars=2]
 * @param {TimeSignature} [signature=[4, 4]]
 * @param {SignatureMapEntry[] | null} [signatureMap=null]
 * @returns {Array<{ bar: number, beat: number, posPpqn: number }>}
 */
export function computeTimelineTicks(
  bars = 2,
  signature = [4, 4],
  signatureMap = null,
) {
  const safeBars = Math.max(1, Number(bars) || 1);
  if (Array.isArray(signatureMap) && signatureMap.length > 0) {
    const timeline = getBarTimeline({
      lengthBars: safeBars,
      signature,
      signatureMap,
    });
    const ticks = [];
    for (const barInfo of timeline) {
      const [num, den] = barInfo.signature;
      const beatPulses = Math.round((PPQN.Whole || 3840) / (den || 4));
      const numBeats = Math.max(1, Number(num) || 4);
      for (let beat = 1; beat <= numBeats; beat++) {
        ticks.push({
          bar: barInfo.bar,
          beat,
          posPpqn: barInfo.startPulse + (beat - 1) * beatPulses,
        });
      }
    }
    return ticks;
  }

  const [numBeats = 4, den = 4] = Array.isArray(signature) ? signature : [4, 4];
  const pulsesPerBar = barPulses([numBeats, den]);
  const beatPulses = Math.round((PPQN.Whole || 3840) / (den || 4));
  const ticks = [];
  for (let b = 1; b <= safeBars; b++) {
    for (let beat = 1; beat <= numBeats; beat++) {
      ticks.push({
        bar: b,
        beat,
        posPpqn: (b - 1) * pulsesPerBar + (beat - 1) * beatPulses,
      });
    }
  }
  return ticks;
}
