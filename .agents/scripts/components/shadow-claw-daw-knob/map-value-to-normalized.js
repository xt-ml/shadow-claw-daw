/**
 * Maps a parameter value within `[min, max]` to a normalized `[0, 1]` range.
 *
 * @param {number} val
 * @param {number} [min]
 * @param {number} [max]
 * @param {string} [scaling]
 * @returns {number}
 */
export function mapValueToNormalized(
  val,
  min = 0,
  max = 1,
  scaling = "linear",
) {
  const clampedVal = Math.max(min, Math.min(max, Number(val)));
  if (scaling === "exponential") {
    const positiveMin = Math.max(0.0001, min);
    return Math.log(clampedVal / positiveMin) / Math.log(max / positiveMin);
  }
  return (clampedVal - min) / (max - min || 1);
}
