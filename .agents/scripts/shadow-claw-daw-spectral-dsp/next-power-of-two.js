/**
 * Return smallest power of 2 >= n (minimum 2).
 * @param {number} n
 * @returns {number}
 */
export function nextPowerOfTwo(n) {
  const target = Math.max(2, Math.ceil(Number(n) || 2));
  let p = 2;
  while (p < target) p <<= 1;
  return p;
}
