import { getQwertyKeyMapForLayout } from "../../shadow-claw-daw-midi-io/get-qwerty-key-map-for-layout.js";
import { pitchToNoteName } from "./pitch-to-note-name.js";

/**
 * @typedef {object} MidiKeyboardKeySpec
 * @property {number} pitch
 * @property {string} name
 * @property {boolean} isBlack
 * @property {boolean} isC
 * @property {string | null} shortcut
 */

/** @type {Set<number>} */
const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);

/**
 * Builds an ordered list of piano key descriptors for the on-screen MIDI keyboard.
 *
 * @param {number} [startOctave]
 * @param {number} [octaveCount]
 * @param {string} [keyLayout]
 * @returns {MidiKeyboardKeySpec[]}
 */
export function buildPianoKeys(
  startOctave = 4,
  octaveCount = 2,
  keyLayout = "ableton",
) {
  /** @type {MidiKeyboardKeySpec[]} */
  const keys = [];
  const startPitch = Math.max(0, (Math.round(startOctave) + 1) * 12);
  const count = Math.max(1, Math.round(octaveCount) * 12);
  const shortcutMap = getQwertyKeyMapForLayout(keyLayout);
  for (let i = 0; i < count; i++) {
    const pitch = startPitch + i;
    if (pitch > 127) break;
    const semitone = pitch % 12;
    keys.push({
      pitch,
      name: pitchToNoteName(pitch),
      isBlack: BLACK_SEMITONES.has(semitone),
      isC: semitone === 0,
      shortcut: shortcutMap.get(i) || null,
    });
  }
  return keys;
}
