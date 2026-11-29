/**
 * Computes the standard Yamaha DX7 7-bit two's-complement SysEx checksum.
 *
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function dx7SysexChecksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    sum -= bytes[i];
  }
  return sum & 0x7f;
}
