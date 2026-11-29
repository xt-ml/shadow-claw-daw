import { QWERTY_LAYOUTS } from "./qwerty-layouts.js";

/**
 * Builds a map from semitone offset to display key label for a QWERTY layout.
 *
 * @param {string} [layoutId="ableton"] - QWERTY layout identifier
 * @returns {Map<number, string>} Map of semitone offset to key label
 */
export function getQwertyKeyMapForLayout(layoutId = "ableton") {
  const layout = QWERTY_LAYOUTS[layoutId] || QWERTY_LAYOUTS.ableton;
  /** @type {Map<number, string>} */
  const map = new Map();
  for (const entry of layout.notes) {
    map.set(entry.offset, entry.label);
  }
  return map;
}
