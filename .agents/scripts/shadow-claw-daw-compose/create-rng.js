/**
 * Creates a Mulberry32 deterministic pseudo-random number generator in `[0, 1)`.
 *
 * @param {number} [seed=42]
 * @returns {() => number}
 */
export function createRng(seed = 42) {
  let s = Math.floor(Math.abs(Number(seed) || 42)) + 1;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
