/**
 * Maps a normalized `[0, 1]` value to a parameter value using linear or exponential scaling.
 *
 * @param {number} norm
 * @param {number} [min]
 * @param {number} [max]
 * @param {string} [scaling]
 * @returns {number}
 */
export function mapNormalizedToValue(
  norm,
  min = 0,
  max = 1,
  scaling = "linear",
) {
  const clampedNorm = Math.max(0, Math.min(1, Number(norm)));
  if (scaling === "exponential") {
    const positiveMin = Math.max(0.0001, min);
    return positiveMin * Math.pow(max / positiveMin, clampedNorm);
  }
  return min + (max - min) * clampedNorm;
}
