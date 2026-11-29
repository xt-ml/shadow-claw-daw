/**
 * Encodes an integer value as a Variable-Length Quantity (VLQ).
 * Most significant 7 bits first, with bit 7 set on all bytes except the last.
 *
 * @param {number} value - Non-negative integer value to encode
 * @returns {Uint8Array} VLQ-encoded bytes
 */
export function writeVarLen(value) {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  v >>>= 7;
  while (v > 0) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  return new Uint8Array(bytes.reverse());
}
