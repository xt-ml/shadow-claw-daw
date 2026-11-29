/**
 * Converts a decibel level to linear amplitude (returns `0` at or below `-100` dB).
 *
 * @param {number} db
 * @returns {number}
 */
export function dbToLin(db) {
  if (db <= -100) return 0;
  return Math.pow(10, db / 20);
}
