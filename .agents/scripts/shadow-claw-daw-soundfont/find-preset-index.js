/** @import { SimplifiedSoundfont } from "./simplify-soundfont.js" */

/**
 * Find the preset array index matching a MIDI program and bank in a simplified SoundFont.
 * @param {SimplifiedSoundfont | null | undefined} simpleSoundfont
 * @param {number} [program=0]
 * @param {number} [bank=0]
 * @returns {number}
 */
export function findPresetIndex(simpleSoundfont, program = 0, bank = 0) {
  if (!simpleSoundfont || !Array.isArray(simpleSoundfont.presets)) return 0;
  const maxIdx = Math.max(0, simpleSoundfont.presets.length - 1);
  if (simpleSoundfont.programMap) {
    const exact = simpleSoundfont.programMap[`${bank}:${program}`];
    if (typeof exact === "number") return exact;
    if (bank !== 0) {
      const bank0 = simpleSoundfont.programMap[`0:${program}`];
      if (typeof bank0 === "number") return bank0;
    }
    // Fall back to first program in requested bank if specific program missing
    const meta = simpleSoundfont.presetsMeta;
    if (Array.isArray(meta)) {
      const sameBank = meta.findIndex((p) => p.bank === bank);
      if (sameBank !== -1) return sameBank;
    }
  }
  return Math.max(0, Math.min(program, maxIdx));
}
