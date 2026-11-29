/** @import { DawProject, TimeSignature } from "../types.js" */
import { PPQN } from "./ppqn.js";
import { barPulses } from "./bar-pulses.js";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";

/**
 * Resolves a PPQN pulse position into 1-based bar, 1-based beat, beat offset, and active bar signature.
 *
 * @param {number} pulse
 * @param {Partial<DawProject> | null | undefined} project
 * @returns {{
 *   bar: number,
 *   beat: number,
 *   beatOffset: number,
 *   barStartPulse: number,
 *   barPulseCount: number,
 *   signature: TimeSignature
 * }}
 */
export function pulseToBarBeat(pulse, project) {
  const pos = Math.max(0, Number(pulse) || 0);
  const sigMap = getNormalizedSignatureMap(project);
  if (sigMap.length === 1) {
    const sig = sigMap[0].signature;
    const barPulseCount = Math.max(1, barPulses(sig));
    const bar = Math.floor(pos / barPulseCount) + 1;
    const barStartPulse = (bar - 1) * barPulseCount;
    const rem = pos - barStartPulse;
    const beat = Math.floor(rem / PPQN.Quarter) + 1;
    const beatOffset = rem % PPQN.Quarter;
    return {
      bar,
      beat,
      beatOffset,
      barStartPulse,
      barPulseCount,
      signature: sig,
    };
  }

  let currentPulse = 0;
  let barNum = 1;
  let mapIdx = 0;

  // Walk bars until we find the bar containing `pos`
  while (true) {
    while (
      mapIdx + 1 < sigMap.length &&
      currentPulse >= sigMap[mapIdx + 1].pulse
    ) {
      mapIdx++;
    }
    const sig = sigMap[mapIdx].signature;
    const barPulseCount = Math.max(1, barPulses(sig));
    const nextSwitch =
      mapIdx + 1 < sigMap.length ? sigMap[mapIdx + 1].pulse : Infinity;
    const barEnd = Math.min(currentPulse + barPulseCount, nextSwitch);

    if (pos < barEnd || mapIdx === sigMap.length - 1) {
      if (mapIdx === sigMap.length - 1 && pos >= currentPulse + barPulseCount) {
        const extraBars = Math.floor((pos - currentPulse) / barPulseCount);
        barNum += extraBars;
        currentPulse += extraBars * barPulseCount;
      }
      const rem = pos - currentPulse;
      const beat = Math.floor(rem / PPQN.Quarter) + 1;
      const beatOffset = rem % PPQN.Quarter;
      return {
        bar: barNum,
        beat,
        beatOffset,
        barStartPulse: currentPulse,
        barPulseCount,
        signature: sig,
      };
    }

    currentPulse = barEnd;
    barNum++;
  }
}
