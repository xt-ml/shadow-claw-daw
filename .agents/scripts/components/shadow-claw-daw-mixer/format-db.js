/**
 * Formats a decibel level for mixer readout display.
 *
 * @param {number} db
 * @returns {string}
 */
export function formatDb(db) {
  if (db <= -70) return "-∞ dB";
  return `${db.toFixed(1)} dB`;
}
