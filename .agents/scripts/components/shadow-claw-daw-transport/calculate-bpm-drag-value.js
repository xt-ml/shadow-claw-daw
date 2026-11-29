/**
 * Calculates clamped BPM value from vertical pointer drag coordinates.
 *
 * @param {object} options
 * @param {number} options.startY
 * @param {number} options.currentY
 * @param {number} [options.startValue=120]
 * @param {number} [options.min=20]
 * @param {number} [options.max=300]
 * @param {number} [options.pixelsPerUnit=2]
 * @param {boolean} [options.shiftKey=false]
 * @param {number} [options.shiftMultiplier=0.2]
 * @returns {number}
 */
export function calculateBpmDragValue({
  startY,
  currentY,
  startValue = 120,
  min = 20,
  max = 300,
  pixelsPerUnit = 2,
  shiftKey = false,
  shiftMultiplier = 0.2,
}) {
  if (typeof startY !== "number" || typeof currentY !== "number") {
    return Math.max(min, Math.min(max, Math.round(startValue)));
  }
  const deltaY = startY - currentY;
  const rate = shiftKey
    ? (1 / pixelsPerUnit) * shiftMultiplier
    : 1 / pixelsPerUnit;
  const deltaValue = Math.round(deltaY * rate);
  const nextVal = Math.round(startValue + deltaValue);
  return Math.max(min, Math.min(max, nextVal));
}
