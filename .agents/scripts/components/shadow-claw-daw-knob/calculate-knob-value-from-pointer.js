import { mapNormalizedToValue } from "./map-normalized-to-value.js";

/**
 * @typedef {object} KnobPointerCalcOptions
 * @property {number} [startY]
 * @property {number} [currentY]
 * @property {number} [startNorm]
 * @property {number} [min]
 * @property {number} [max]
 * @property {string} [scaling]
 * @property {boolean} [shiftKey]
 * @property {number} [sensitivity]
 * @property {number} [shiftSensitivity]
 */

/**
 * Computes the updated knob value from a vertical pointer drag delta.
 *
 * @param {KnobPointerCalcOptions} options
 * @returns {number}
 */
export function calculateKnobValueFromPointer({
  startY,
  currentY,
  startNorm = 0.5,
  min = 0,
  max = 1,
  scaling = "linear",
  shiftKey = false,
  sensitivity = 0.005,
  shiftSensitivity = 0.001,
}) {
  if (typeof startY !== "number" || typeof currentY !== "number") {
    return mapNormalizedToValue(startNorm, min, max, scaling);
  }
  const deltaY = startY - currentY;
  const sens = shiftKey ? shiftSensitivity : sensitivity;
  const newNorm = Math.max(0, Math.min(1, startNorm + deltaY * sens));
  return mapNormalizedToValue(newNorm, min, max, scaling);
}
