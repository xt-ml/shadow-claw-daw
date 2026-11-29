import { mapNormalizedToValue } from "./map-normalized-to-value.js";
import { mapValueToNormalized } from "./map-value-to-normalized.js";

/**
 * @typedef {object} KnobWheelCalcOptions
 * @property {number} currentValue
 * @property {number} deltaY
 * @property {number} [min]
 * @property {number} [max]
 * @property {string} [scaling]
 * @property {boolean} [shiftKey]
 * @property {number} [step]
 * @property {number} [shiftMultiplier]
 */

/**
 * Computes the updated knob value from a mouse wheel delta.
 *
 * @param {KnobWheelCalcOptions} options
 * @returns {number}
 */
export function calculateKnobValueFromWheel({
  currentValue,
  deltaY,
  min = 0,
  max = 1,
  scaling = "linear",
  shiftKey = false,
  step = 0.03,
  shiftMultiplier = 0.25,
}) {
  if (deltaY === 0) {
    return Math.max(min, Math.min(max, Number(currentValue)));
  }
  const norm = mapValueToNormalized(currentValue, min, max, scaling);
  const direction = deltaY > 0 ? -1 : 1;
  const effectiveStep = shiftKey ? step * shiftMultiplier : step;
  const nextNorm = Math.max(0, Math.min(1, norm + direction * effectiveStep));
  return mapNormalizedToValue(nextNorm, min, max, scaling);
}
