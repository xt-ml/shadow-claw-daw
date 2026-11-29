/** @import { DawProject, TimeSignature } from "../types.js" */
import { barPulses } from "./bar-pulses.js";
import { beatsPerBar } from "./beats-per-bar.js";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";

/**
 * @typedef {object} TimelineBarInfo
 * @property {number} bar
 * @property {number} startPulse
 * @property {number} endPulse
 * @property {number} lengthPulses
 * @property {TimeSignature} signature
 * @property {number} beatsPerBar
 */

/**
 * Computes per-bar pulse ranges and time signatures across `maxBars` (or `project.lengthBars`).
 *
 * @param {Partial<DawProject> | null | undefined} project
 * @param {number | null} [maxBars=null]
 * @returns {TimelineBarInfo[]}
 */
export function getBarTimeline(project, maxBars = null) {
  const sigMap = getNormalizedSignatureMap(project);
  const lengthBars = Math.max(
    1,
    Math.round(Number(maxBars ?? project?.lengthBars ?? 1)),
  );
  /** @type {TimelineBarInfo[]} */
  const bars = [];
  let currentPulse = 0;
  let mapIdx = 0;

  for (let b = 1; b <= lengthBars; b++) {
    while (
      mapIdx + 1 < sigMap.length &&
      currentPulse >= sigMap[mapIdx + 1].pulse
    ) {
      mapIdx++;
    }
    const sig = sigMap[mapIdx].signature;
    const lengthPulses = barPulses(sig);
    bars.push({
      bar: b,
      startPulse: currentPulse,
      endPulse: currentPulse + lengthPulses,
      lengthPulses,
      signature: sig,
      beatsPerBar: beatsPerBar(sig),
    });
    currentPulse += lengthPulses;
  }
  return bars;
}
