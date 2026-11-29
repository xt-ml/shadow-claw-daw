import { DX7_PATCH_SIZE } from "./dx7-patch-size.js";
import { DX7_VOICE_SIZE } from "./dx7-voice-size.js";
import { dx7SysexChecksum } from "./dx7-sysex-checksum.js";
import { tubularParamsToDx7Patch } from "./tubular-params-to-dx7-patch.js";

/**
 * Encodes `tubular` synth parameters into a 163-byte DX7 single-voice `.syx` message.
 *
 * @param {Record<string, any>} [params={}]
 * @param {string | null} [name=null]
 * @returns {Uint8Array}
 */
export function encodeDx7SysexVoice(params = {}, name = null) {
  const patch = tubularParamsToDx7Patch(params, name);
  const out = new Uint8Array(DX7_VOICE_SIZE);
  out.set([0xf0, 0x43, 0x00, 0x00, 0x01, 0x1b], 0);
  out.set(patch, 6);
  out[6 + DX7_PATCH_SIZE] = dx7SysexChecksum(patch);
  out[DX7_VOICE_SIZE - 1] = 0xf7;
  return out;
}
