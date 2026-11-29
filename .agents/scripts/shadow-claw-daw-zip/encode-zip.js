/** @import { ZipEntryInput } from "../types.js" */
import { computeCrc32 } from "./compute-crc32.js";

/**
 * Normalizes a string, ArrayBuffer, or ArrayBufferView payload to a Uint8Array.
 *
 * @param {string | Uint8Array | ArrayBuffer | ArrayBufferView} input
 * @returns {Uint8Array}
 */
function toUint8Array(input) {
  if (typeof input === "string") {
    return new TextEncoder().encode(input);
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return new TextEncoder().encode(String(input || ""));
}

/**
 * Encodes an array of file entries into a standard ZIP archive ArrayBuffer.
 * Uses STORE (method = 0) with UTF-8 filename flags.
 *
 * @param {ZipEntryInput[]} [entries=[]]
 * @returns {ArrayBuffer}
 */
export function encodeZip(entries = []) {
  const encoder = new TextEncoder();
  /** @type {Array<{ nameBytes: Uint8Array, dataBytes: Uint8Array, crc: number, localHeaderSize: number, cdEntrySize: number }>} */
  const prepared = [];
  let localHeadersTotalSize = 0;
  let cdTotalSize = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name.replace(/\\/g, "/"));
    const dataBytes = toUint8Array(entry.data);
    const crc = computeCrc32(dataBytes);
    const localHeaderSize = 30 + nameBytes.length + dataBytes.length;
    const cdEntrySize = 46 + nameBytes.length;

    prepared.push({
      nameBytes,
      dataBytes,
      crc,
      localHeaderSize,
      cdEntrySize,
    });

    localHeadersTotalSize += localHeaderSize;
    cdTotalSize += cdEntrySize;
  }

  const eocdSize = 22;
  const totalBufferSize = localHeadersTotalSize + cdTotalSize + eocdSize;
  const buffer = new ArrayBuffer(totalBufferSize);
  const view = new DataView(buffer);
  const uint8 = new Uint8Array(buffer);

  let localOffset = 0;
  const cdRecords = [];

  // 1. Write Local File Headers + File Payloads
  for (const item of prepared) {
    const recordOffset = localOffset;

    // Local file header signature (0x04034b50)
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(localOffset + 6, 0x0800, true); // General purpose flag (Bit 11: UTF-8)
    view.setUint16(localOffset + 8, 0, true); // Compression method (0 = STORE)
    view.setUint16(localOffset + 10, 0, true); // Last mod file time
    view.setUint16(localOffset + 12, 0, true); // Last mod file date
    view.setUint32(localOffset + 14, item.crc, true); // CRC-32
    view.setUint32(localOffset + 18, item.dataBytes.length, true); // Compressed size
    view.setUint32(localOffset + 22, item.dataBytes.length, true); // Uncompressed size
    view.setUint16(localOffset + 26, item.nameBytes.length, true); // Filename length
    view.setUint16(localOffset + 28, 0, true); // Extra field length

    // Copy filename
    uint8.set(item.nameBytes, localOffset + 30);
    // Copy data payload
    uint8.set(item.dataBytes, localOffset + 30 + item.nameBytes.length);

    cdRecords.push({
      nameBytes: item.nameBytes,
      dataLength: item.dataBytes.length,
      crc: item.crc,
      localOffset: recordOffset,
    });

    localOffset += item.localHeaderSize;
  }

  const cdOffset = localOffset;

  // 2. Write Central Directory Headers
  for (const item of cdRecords) {
    view.setUint32(localOffset, 0x02014b50, true); // Central directory signature
    view.setUint16(localOffset + 4, 20, true); // Version made by
    view.setUint16(localOffset + 6, 20, true); // Version needed to extract
    view.setUint16(localOffset + 8, 0x0800, true); // General purpose flag (UTF-8)
    view.setUint16(localOffset + 10, 0, true); // Compression method (0 = STORE)
    view.setUint16(localOffset + 12, 0, true); // Last mod time
    view.setUint16(localOffset + 14, 0, true); // Last mod date
    view.setUint32(localOffset + 16, item.crc, true); // CRC-32
    view.setUint32(localOffset + 20, item.dataLength, true); // Compressed size
    view.setUint32(localOffset + 24, item.dataLength, true); // Uncompressed size
    view.setUint16(localOffset + 28, item.nameBytes.length, true); // Filename length
    view.setUint16(localOffset + 30, 0, true); // Extra field length
    view.setUint16(localOffset + 32, 0, true); // File comment length
    view.setUint16(localOffset + 34, 0, true); // Disk number start
    view.setUint16(localOffset + 36, 0, true); // Internal attributes
    view.setUint32(localOffset + 38, 0, true); // External attributes
    view.setUint32(localOffset + 42, item.localOffset, true); // Local header offset

    uint8.set(item.nameBytes, localOffset + 46);
    localOffset += 46 + item.nameBytes.length;
  }

  // 3. Write End of Central Directory Record (EOCD)
  view.setUint32(localOffset, 0x06054b50, true); // EOCD signature
  view.setUint16(localOffset + 4, 0, true); // Disk number
  view.setUint16(localOffset + 6, 0, true); // Start disk
  view.setUint16(localOffset + 8, cdRecords.length, true); // Entries on disk
  view.setUint16(localOffset + 10, cdRecords.length, true); // Total entries
  view.setUint32(localOffset + 12, cdTotalSize, true); // Size of CD
  view.setUint32(localOffset + 16, cdOffset, true); // Offset of CD
  view.setUint16(localOffset + 20, 0, true); // Comment length

  return buffer;
}
