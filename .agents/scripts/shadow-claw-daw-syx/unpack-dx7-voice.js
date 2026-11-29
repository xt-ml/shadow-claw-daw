import { DX7_PATCH_SIZE } from "./dx7-patch-size.js";

/**
 * Unpacks a 128-byte VMEM cartridge voice into the 155-byte VCED format.
 *
 * @param {Uint8Array} bulk
 * @returns {Uint8Array}
 */
export function unpackDx7Voice(bulk) {
  const patch = new Uint8Array(DX7_PATCH_SIZE);
  for (let op = 0; op < 6; op++) {
    const src = op * 17;
    const dst = op * 21;
    for (let i = 0; i < 11; i++) {
      patch[dst + i] = bulk[src + i] & 0x7f;
    }
    const lrCurves = bulk[src + 11] & 0x0f;
    patch[dst + 11] = lrCurves & 3;
    patch[dst + 12] = (lrCurves >> 2) & 3;
    const detuneRs = bulk[src + 12] & 0x7f;
    patch[dst + 13] = detuneRs & 7;
    const kvsAms = bulk[src + 13] & 0x1f;
    patch[dst + 14] = kvsAms & 3;
    patch[dst + 15] = (kvsAms >> 2) & 7;
    patch[dst + 16] = bulk[src + 14] & 0x7f;
    const coarseMode = bulk[src + 15] & 0x3f;
    patch[dst + 17] = coarseMode & 1;
    patch[dst + 18] = (coarseMode >> 1) & 0x1f;
    patch[dst + 19] = bulk[src + 16] & 0x7f;
    patch[dst + 20] = (detuneRs >> 3) & 0x0f;
  }
  for (let i = 0; i < 8; i++) {
    patch[126 + i] = bulk[102 + i] & 0x7f;
  }
  patch[134] = bulk[110] & 0x1f;
  const syncFb = bulk[111] & 0x0f;
  patch[135] = syncFb & 7;
  patch[136] = (syncFb >> 3) & 1;
  patch[137] = bulk[112] & 0x7f;
  patch[138] = bulk[113] & 0x7f;
  patch[139] = bulk[114] & 0x7f;
  patch[140] = bulk[115] & 0x7f;
  const sensWaveSync = bulk[116] & 0x7f;
  patch[141] = sensWaveSync & 1;
  patch[142] = (sensWaveSync >> 1) & 7;
  patch[143] = (sensWaveSync >> 4) & 7;
  patch[144] = bulk[117] & 0x7f;
  for (let i = 0; i < 10; i++) {
    patch[145 + i] = bulk[118 + i] & 0x7f;
  }
  return patch;
}
