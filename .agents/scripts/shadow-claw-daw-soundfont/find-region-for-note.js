/** @import { SimplifiedSoundfont, SimplifiedSoundfontRegion } from "./simplify-soundfont.js" */

/**
 * Find the matching key/velocity region for a MIDI note within a SoundFont preset.
 * @param {SimplifiedSoundfont} simpleSoundfont
 * @param {number} [presetIndex=0]
 * @param {number} [key=60]
 * @param {number} [velocity=100]
 * @returns {SimplifiedSoundfontRegion | null}
 */
export function findRegionForNote(
  simpleSoundfont,
  presetIndex = 0,
  key = 60,
  velocity = 100,
) {
  const regions = simpleSoundfont.presets[presetIndex];
  if (!regions || regions.length === 0) return null;

  for (const r of regions) {
    if (
      key >= r.keyLo &&
      key <= r.keyHi &&
      velocity >= r.velLo &&
      velocity <= r.velHi
    ) {
      return r;
    }
  }
  // Fallback to first region if note is outside bounds
  return regions[0];
}
