/**
 * @typedef {object} SliderWheelCalcOptions
 * @property {number} currentValue
 * @property {number} deltaY
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {boolean} [shiftKey]
 */

/**
 * Computes the updated vertical fader value from a wheel scroll delta.
 *
 * @param {SliderWheelCalcOptions} options
 * @returns {number}
 */
export function calculateSliderValueFromWheel({
  currentValue,
  deltaY,
  min = 0,
  max = 100,
  step = 2,
  shiftKey = false,
}) {
  if (deltaY === 0)
    return Math.max(min, Math.min(max, Math.round(currentValue)));
  const direction = -Math.sign(deltaY);
  const effectiveStep = shiftKey ? Math.max(1, Math.round(step / 2)) : step;
  const nextVal = Math.round(currentValue + direction * effectiveStep);
  return Math.max(min, Math.min(max, nextVal));
}
