/**
 * Calculates clamped numeric input value from a mouse wheel delta.
 *
 * @param {object} options
 * @param {number} options.currentValue
 * @param {number} options.deltaY
 * @param {number} [options.min=0]
 * @param {number} [options.max=100]
 * @param {number} [options.step=1]
 * @param {number} [options.shiftMultiplier=5]
 * @param {boolean} [options.shiftKey=false]
 * @returns {number}
 */
export function calculateTransportWheelValue({
  currentValue,
  deltaY,
  min = 0,
  max = 100,
  step = 1,
  shiftMultiplier = 5,
  shiftKey = false,
}) {
  if (deltaY === 0) {
    return Math.max(min, Math.min(max, Math.round(currentValue)));
  }
  const direction = -Math.sign(deltaY);
  const effectiveStep = shiftKey ? step * shiftMultiplier : step;
  const nextVal = Math.round(currentValue + direction * effectiveStep);
  return Math.max(min, Math.min(max, nextVal));
}
