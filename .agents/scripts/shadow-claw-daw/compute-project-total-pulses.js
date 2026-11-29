/** @import { DawProject } from "../types.js" */
import { barPulses } from "./bar-pulses.js";
import { getBarTimeline } from "./get-bar-timeline.js";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";

/**
 * Computes the total length of a project in PPQN pulses, accounting for signature changes.
 *
 * @param {Partial<DawProject> | null | undefined} project
 * @returns {number}
 */
export function computeProjectTotalPulses(project) {
  const sigMap = getNormalizedSignatureMap(project);
  const lengthBars = Math.max(1, Math.round(Number(project?.lengthBars || 1)));
  if (sigMap.length === 1) {
    return lengthBars * barPulses(sigMap[0].signature);
  }
  const bars = getBarTimeline(project, lengthBars);
  return bars[bars.length - 1].endPulse;
}
