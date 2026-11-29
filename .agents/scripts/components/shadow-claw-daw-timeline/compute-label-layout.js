/** @import { DawLabel } from "../../types.js" */
/** @import { LabelLayoutItem } from "../types.js" */

/**
 * Computes normalized percentage positions and widths for timeline label markers and regions.
 *
 * @param {DawLabel[]} [labels=[]]
 * @param {number} [totalBeats=16]
 * @returns {LabelLayoutItem[]}
 */
export function computeLabelLayout(labels = [], totalBeats = 16) {
  if (!Array.isArray(labels) || labels.length === 0) return [];
  const safeTotal = Math.max(0.25, Number(totalBeats) || 16);
  return labels.map((label) => {
    const start = Math.max(0, Number(label?.startBeat ?? 0) || 0);
    const end = Math.max(start, Number(label?.endBeat ?? start) || start);
    const isRegion = end > start + 1e-4;
    const leftPct = Math.max(0, Math.min(100, (start / safeTotal) * 100));
    const widthPct = isRegion
      ? Math.max(1, Math.min(100 - leftPct, ((end - start) / safeTotal) * 100))
      : 0;
    return {
      label,
      leftPct: Number(leftPct.toFixed(4)),
      widthPct: Number(widthPct.toFixed(4)),
      isRegion,
    };
  });
}
