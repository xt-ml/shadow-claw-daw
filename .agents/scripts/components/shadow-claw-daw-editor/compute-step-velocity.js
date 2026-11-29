/** @import { DawNote } from "../../types.js" */

import { ppqnToStep } from "../../shadow-claw-daw/ppqn-to-step.js";

/**
 * Returns the maximum note velocity at the specified 16th-note step index.
 *
 * @param {DawNote[]} [notes]
 * @param {number} [step]
 * @returns {number}
 */
export function computeStepVelocity(notes = [], step = 0) {
  if (!Array.isArray(notes) || notes.length === 0) return 0;
  let maxVel = 0;
  for (const n of notes) {
    if (n && n.position !== undefined && ppqnToStep(n.position) === step) {
      const v = typeof n.velocity === "number" ? n.velocity : 0.85;
      if (v > maxVel) maxVel = v;
    }
  }
  return maxVel;
}
