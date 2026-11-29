import { DX7_BANK_BODY } from "./dx7-bank-body.js";
import { DX7_BANK_SIZE } from "./dx7-bank-size.js";
import { DX7_PACKED_SIZE } from "./dx7-packed-size.js";
import { dx7SysexChecksum } from "./dx7-sysex-checksum.js";
import { packDx7Voice } from "./pack-dx7-voice.js";
import { tubularParamsToDx7Patch } from "./tubular-params-to-dx7-patch.js";

/**
 * Encodes up to 32 voice parameter objects into a 4104-byte DX7 bulk `.syx` cartridge.
 *
 * @param {Array<Record<string, any>>} [voices=[]]
 * @returns {Uint8Array}
 */
export function encodeDx7SysexBank(voices = []) {
  const out = new Uint8Array(DX7_BANK_SIZE);
  out.set([0xf0, 0x43, 0x00, 0x09, 0x20, 0x00], 0);
  for (let i = 0; i < 32; i++) {
    const src = voices[i] || voices[0] || {};
    const patch = tubularParamsToDx7Patch(
      src.params || src,
      src.name || src.patchName,
    );
    out.set(packDx7Voice(patch), 6 + i * DX7_PACKED_SIZE);
  }
  out[6 + DX7_BANK_BODY] = dx7SysexChecksum(out.subarray(6, 6 + DX7_BANK_BODY));
  out[DX7_BANK_SIZE - 1] = 0xf7;
  return out;
}
