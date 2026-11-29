/** @import { DawTrack } from "../types.js" */
import { PPQN } from "./ppqn.js";

/**
 * Evaluates a track's automation lane at the given PPQN position using linear interpolation.
 *
 * @param {DawTrack & Record<string, any> | null | undefined} track
 * @param {string} paramName
 * @param {number} ppqn
 * @param {number | undefined} [defaultValue=undefined]
 * @returns {number}
 */
export function automationValueAt(
  track,
  paramName,
  ppqn,
  defaultValue = undefined,
) {
  if (!track || !track.automation) {
    return defaultValue !== undefined
      ? defaultValue
      : (track?.[paramName] ?? track?.params?.[paramName] ?? 0);
  }
  /** @type {Array<{ time: number, value: number }> | undefined} */
  const points = /** @type {any} */ (track.automation[paramName]);
  if (!Array.isArray(points) || points.length === 0) {
    return defaultValue !== undefined
      ? defaultValue
      : (track?.[paramName] ?? track?.params?.[paramName] ?? 0);
  }

  const timeInBeats = ppqn / PPQN.Quarter;

  if (timeInBeats <= points[0].time) {
    return points[0].value;
  }
  if (timeInBeats >= points[points.length - 1].time) {
    return points[points.length - 1].value;
  }

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    if (timeInBeats >= p0.time && timeInBeats <= p1.time) {
      if (p1.time === p0.time) return p0.value;
      const frac = (timeInBeats - p0.time) / (p1.time - p0.time);
      return p0.value + (p1.value - p0.value) * frac;
    }
  }

  return points[points.length - 1].value;
}
