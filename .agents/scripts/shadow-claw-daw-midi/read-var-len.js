/**
 * Decodes a Variable-Length Quantity (VLQ) from a Uint8Array.
 *
 * @param {Uint8Array} data - Raw MIDI byte buffer
 * @param {number} [offset=0] - Byte offset at which to start reading
 * @returns {{ value: number, bytesRead: number }} Decoded integer value and byte count consumed
 */
export function readVarLen(data, offset = 0) {
  let value = 0;
  let bytesRead = 0;
  let byte;
  do {
    if (offset + bytesRead >= data.length) {
      throw new Error(
        "Unexpected end of data reading variable-length quantity",
      );
    }
    byte = data[offset + bytesRead];
    bytesRead++;
    value = (value << 7) | (byte & 0x7f);
  } while (byte & 0x80);
  return { value, bytesRead };
}
