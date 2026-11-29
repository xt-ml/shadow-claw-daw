/**
 * @typedef {object} SliderPointerCalcOptions
 * @property {number} clientY
 * @property {{ height: number, bottom: number } | DOMRect | null | undefined} rect
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [padding]
 */

/**
 * Computes the vertical fader slider value from a pointer Y coordinate.
 *
 * @param {SliderPointerCalcOptions} options
 * @returns {number}
 */
export function calculateSliderValueFromPointer({
  clientY,
  rect,
  min = 0,
  max = 100,
  padding = 8,
}) {
  if (!rect || rect.height <= 0) return min;
  const usableHeight =
    rect.height > padding * 2 ? rect.height - padding * 2 : rect.height;
  const y =
    rect.height > padding * 2
      ? rect.bottom - padding - clientY
      : rect.bottom - clientY;
  const norm = Math.max(0, Math.min(1, y / usableHeight));
  return Math.round(min + norm * (max - min));
}
