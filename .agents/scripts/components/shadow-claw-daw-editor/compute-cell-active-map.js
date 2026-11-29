/** @import { DawNote } from "../../types.js" */

import { ppqnToStep } from "../../shadow-claw-daw/ppqn-to-step.js";

/**
 * Indexes active note positions into a `"pitch:step"` lookup set for O(1) cell rendering.
 *
 * @param {DawNote[]} [notes]
 * @returns {Set<string>}
 */
export function computeCellActiveMap(notes = []) {
  /** @type {Set<string>} */
  const map = new Set();
  if (!Array.isArray(notes)) return map;
  for (const n of notes) {
    if (n && n.pitch !== undefined && n.position !== undefined) {
      const step = ppqnToStep(n.position);
      map.add(`${n.pitch}:${step}`);
    }
  }
  return map;
}
