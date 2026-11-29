/** @import { DawProject } from "../types.js" */
import { barPulses } from "./bar-pulses.js";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";
import { pulseToBarBeat } from "./pulse-to-bar-beat.js";

/**
 * Expands `project.lengthBars` (up to 512) if needed so the project spans `endPulses`.
 *
 * @param {DawProject | null | undefined} project
 * @param {number} endPulses
 * @returns {void}
 */
export function ensureProjectCoversPulses(project, endPulses) {
  if (!project || !Number.isFinite(endPulses) || endPulses <= 0) return;
  const sigMap = getNormalizedSignatureMap(project);
  if (sigMap.length === 1) {
    const pulsesPerBar = Math.max(1, barPulses(sigMap[0].signature));
    const neededBars = Math.min(512, Math.ceil(endPulses / pulsesPerBar));
    if (neededBars > (project.lengthBars || 1)) {
      project.lengthBars = neededBars;
    }
    return;
  }

  const endInfo = pulseToBarBeat(Math.max(0, endPulses - 1), project);
  const neededBars = Math.min(512, endInfo.bar);
  if (neededBars > (project.lengthBars || 1)) {
    project.lengthBars = neededBars;
  }
}
