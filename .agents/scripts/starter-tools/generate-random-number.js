/**
 * Generates a random integer between min and max (inclusive).
 *
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function generateRandomNumber(min = 1, max = 1000000) {
  const effectiveMin = Math.ceil(min);
  const effectiveMax = Math.floor(max);
  return (
    Math.floor(Math.random() * (effectiveMax - effectiveMin + 1)) + effectiveMin
  );
}
