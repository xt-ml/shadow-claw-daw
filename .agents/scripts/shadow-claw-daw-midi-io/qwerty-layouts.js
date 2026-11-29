/**
 * @typedef {object} QwertyNoteMapping
 * @property {string} code - KeyboardEvent.code
 * @property {string} key - Lowercase key character
 * @property {string} label - Display label for the keycap
 * @property {number} offset - Semitone offset from base octave
 */

/**
 * @typedef {object} QwertyLayoutDefinition
 * @property {string} id
 * @property {string} label
 * @property {string} hint
 * @property {readonly string[]} octaveDownKeys
 * @property {readonly string[]} octaveDownCodes
 * @property {readonly string[]} octaveUpKeys
 * @property {readonly string[]} octaveUpCodes
 * @property {readonly QwertyNoteMapping[]} notes
 */

/**
 * Freezes an array of QWERTY note mappings.
 *
 * @param {QwertyNoteMapping[]} notes
 * @returns {readonly QwertyNoteMapping[]}
 */
function freezeNotes(notes) {
  return Object.freeze(notes.map((n) => Object.freeze({ ...n })));
}

/**
 * Supported QWERTY keyboard-to-MIDI note layouts.
 *
 * @type {{ readonly ableton: QwertyLayoutDefinition, readonly "two-octave": QwertyLayoutDefinition } & Readonly<Record<string, QwertyLayoutDefinition>>}
 */
export const QWERTY_LAYOUTS = Object.freeze({
  ableton: Object.freeze({
    id: "ableton",
    label: "A–'",
    hint: "QWERTY: A–' · Z/X Oct",
    octaveDownKeys: Object.freeze(["z", "-"]),
    octaveDownCodes: Object.freeze(["KeyZ", "Minus"]),
    octaveUpKeys: Object.freeze(["x", "="]),
    octaveUpCodes: Object.freeze(["KeyX", "Equal"]),
    notes: freezeNotes([
      { code: "KeyA", key: "a", label: "A", offset: 0 },
      { code: "KeyW", key: "w", label: "W", offset: 1 },
      { code: "KeyS", key: "s", label: "S", offset: 2 },
      { code: "KeyE", key: "e", label: "E", offset: 3 },
      { code: "KeyD", key: "d", label: "D", offset: 4 },
      { code: "KeyF", key: "f", label: "F", offset: 5 },
      { code: "KeyT", key: "t", label: "T", offset: 6 },
      { code: "KeyG", key: "g", label: "G", offset: 7 },
      { code: "KeyY", key: "y", label: "Y", offset: 8 },
      { code: "KeyH", key: "h", label: "H", offset: 9 },
      { code: "KeyU", key: "u", label: "U", offset: 10 },
      { code: "KeyJ", key: "j", label: "J", offset: 11 },
      { code: "KeyK", key: "k", label: "K", offset: 12 },
      { code: "KeyO", key: "o", label: "O", offset: 13 },
      { code: "KeyL", key: "l", label: "L", offset: 14 },
      { code: "KeyP", key: "p", label: "P", offset: 15 },
      { code: "Semicolon", key: ";", label: ";", offset: 16 },
      { code: "Quote", key: "'", label: "'", offset: 17 },
    ]),
  }),
  "two-octave": Object.freeze({
    id: "two-octave",
    label: "Z–U (2 Oct)",
    hint: "QWERTY: Z–M / Q–U · -/= Oct",
    octaveDownKeys: Object.freeze(["-", "["]),
    octaveDownCodes: Object.freeze(["Minus", "BracketLeft"]),
    octaveUpKeys: Object.freeze(["=", "]"]),
    octaveUpCodes: Object.freeze(["Equal", "BracketRight"]),
    notes: freezeNotes([
      { code: "KeyZ", key: "z", label: "Z", offset: 0 },
      { code: "KeyS", key: "s", label: "S", offset: 1 },
      { code: "KeyX", key: "x", label: "X", offset: 2 },
      { code: "KeyD", key: "d", label: "D", offset: 3 },
      { code: "KeyC", key: "c", label: "C", offset: 4 },
      { code: "KeyV", key: "v", label: "V", offset: 5 },
      { code: "KeyG", key: "g", label: "G", offset: 6 },
      { code: "KeyB", key: "b", label: "B", offset: 7 },
      { code: "KeyH", key: "h", label: "H", offset: 8 },
      { code: "KeyN", key: "n", label: "N", offset: 9 },
      { code: "KeyJ", key: "j", label: "J", offset: 10 },
      { code: "KeyM", key: "m", label: "M", offset: 11 },
      { code: "KeyQ", key: "q", label: "Q", offset: 12 },
      { code: "Digit2", key: "2", label: "2", offset: 13 },
      { code: "KeyW", key: "w", label: "W", offset: 14 },
      { code: "Digit3", key: "3", label: "3", offset: 15 },
      { code: "KeyE", key: "e", label: "E", offset: 16 },
      { code: "KeyR", key: "r", label: "R", offset: 17 },
      { code: "Digit5", key: "5", label: "5", offset: 18 },
      { code: "KeyT", key: "t", label: "T", offset: 19 },
      { code: "Digit6", key: "6", label: "6", offset: 20 },
      { code: "KeyY", key: "y", label: "Y", offset: 21 },
      { code: "Digit7", key: "7", label: "7", offset: 22 },
      { code: "KeyU", key: "u", label: "U", offset: 23 },
    ]),
  }),
});
