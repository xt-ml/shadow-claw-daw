import { DX7_PACKED_SIZE } from "./dx7-packed-size.js";

/**
 * Packs a 155-byte VCED voice into a 128-byte VMEM cartridge slot.
 *
 * @param {Uint8Array} patch
 * @returns {Uint8Array}
 */
export function packDx7Voice(patch) {
  const bulk = new Uint8Array(DX7_PACKED_SIZE);
  for (let op = 0; op < 6; op++) {
    const src = op * 21;
    const dst = op * 17;
    bulk.set(patch.subarray(src, src + 11), dst);
    bulk[dst + 11] = ((patch[src + 12] & 3) << 2) | (patch[src + 11] & 3);
    bulk[dst + 12] = ((patch[src + 20] & 0x0f) << 3) | (patch[src + 13] & 7);
    bulk[dst + 13] = ((patch[src + 15] & 7) << 2) | (patch[src + 14] & 3);
    bulk[dst + 14] = patch[src + 16] & 0x7f;
    bulk[dst + 15] = ((patch[src + 18] & 0x1f) << 1) | (patch[src + 17] & 1);
    bulk[dst + 16] = patch[src + 19] & 0x7f;
  }
  bulk.set(patch.subarray(126, 134), 102);
  bulk[110] = patch[134] & 0x1f;
  bulk[111] = ((patch[136] & 1) << 3) | (patch[135] & 7);
  bulk.set(patch.subarray(137, 141), 112);
  bulk[116] =
    ((patch[143] & 7) << 4) | ((patch[142] & 7) << 1) | (patch[141] & 1);
  bulk[117] = patch[144] & 0x7f;
  bulk.set(patch.subarray(145, 155), 118);
  return bulk;
}
