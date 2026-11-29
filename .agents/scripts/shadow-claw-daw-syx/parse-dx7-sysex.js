import { DX7_BANK_BODY } from "./dx7-bank-body.js";
import { DX7_BANK_SIZE } from "./dx7-bank-size.js";
import { DX7_PACKED_SIZE } from "./dx7-packed-size.js";
import { DX7_PATCH_SIZE } from "./dx7-patch-size.js";
import { DX7_VOICE_SIZE } from "./dx7-voice-size.js";
import { dx7PatchToTubularParams } from "./dx7-patch-to-tubular-params.js";
import { dx7SysexChecksum } from "./dx7-sysex-checksum.js";
import { unpackDx7Voice } from "./unpack-dx7-voice.js";

/**
 * Parses a DX7 `.syx` buffer (163-byte single VCED, 155-byte raw VCED,
 * 4104-byte 32-voice VMEM cartridge, or 4096-byte raw VMEM body) into voices.
 *
 * @param {ArrayBuffer | Uint8Array} inputBuffer
 * @returns {Array<{ index: number, name: string, algorithm: number, feedback: number, params: Record<string, any> }>}
 */
export function parseDx7Sysex(inputBuffer) {
  const bytes =
    inputBuffer instanceof Uint8Array
      ? inputBuffer
      : new Uint8Array(inputBuffer || 0);

  if (bytes.length === DX7_BANK_BODY && bytes[0] !== 0xf0) {
    /** @type {Array<{ index: number, name: string, algorithm: number, feedback: number, params: Record<string, any> }>} */
    const voices = [];
    for (let i = 0; i < 32; i++) {
      const slot = bytes.subarray(
        i * DX7_PACKED_SIZE,
        (i + 1) * DX7_PACKED_SIZE,
      );
      voices.push(dx7PatchToTubularParams(unpackDx7Voice(slot), i));
    }
    return voices;
  }

  if (bytes.length === DX7_PATCH_SIZE && bytes[0] !== 0xf0) {
    return [dx7PatchToTubularParams(bytes, 0)];
  }

  /** @type {Array<{ index: number, name: string, algorithm: number, feedback: number, params: Record<string, any> }>} */
  const voices = [];
  let cursor = 0;
  while (cursor < bytes.length) {
    const start = bytes.indexOf(0xf0, cursor);
    if (start < 0) break;
    const end = bytes.indexOf(0xf7, start);
    if (end < 0) {
      throw new Error("Unterminated DX7 SysEx message");
    }
    const msg = bytes.subarray(start, end + 1);
    const isBank =
      msg.length === DX7_BANK_SIZE &&
      msg[1] === 0x43 &&
      (msg[2] & 0xf0) === 0 &&
      msg[3] === 0x09 &&
      msg[4] === 0x20 &&
      msg[5] === 0x00;
    const isVoice =
      msg.length === DX7_VOICE_SIZE &&
      msg[1] === 0x43 &&
      (msg[2] & 0xf0) === 0 &&
      msg[3] === 0x00 &&
      msg[4] === 0x01 &&
      msg[5] === 0x1b;

    if (isBank) {
      const body = msg.subarray(6, 6 + DX7_BANK_BODY);
      if (dx7SysexChecksum(body) !== msg[6 + DX7_BANK_BODY]) {
        throw new Error("DX7 bank SysEx checksum mismatch");
      }
      for (let i = 0; i < 32; i++) {
        const slot = body.subarray(
          i * DX7_PACKED_SIZE,
          (i + 1) * DX7_PACKED_SIZE,
        );
        voices.push(
          dx7PatchToTubularParams(unpackDx7Voice(slot), voices.length),
        );
      }
    } else if (isVoice) {
      const data = msg.subarray(6, 6 + DX7_PATCH_SIZE);
      if (dx7SysexChecksum(data) !== msg[6 + DX7_PATCH_SIZE]) {
        throw new Error("DX7 single-voice SysEx checksum mismatch");
      }
      voices.push(dx7PatchToTubularParams(data, voices.length));
    } else {
      throw new Error(
        `Unsupported DX7 SysEx message length (${msg.length} bytes)`,
      );
    }
    cursor = end + 1;
  }

  if (voices.length === 0) {
    throw new Error("No DX7 voices found in SysEx data");
  }
  return voices;
}
