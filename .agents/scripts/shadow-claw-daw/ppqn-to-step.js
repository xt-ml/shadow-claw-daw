import { PPQN } from "./ppqn.js";

/**
 * Converts a PPQN pulse position into a zero-based 16th-note step index.
 *
 * @param {number} ppqn
 * @returns {number}
 */
export function ppqnToStep(ppqn) {
  return Math.floor(ppqn / PPQN.SemiQuaver);
}
