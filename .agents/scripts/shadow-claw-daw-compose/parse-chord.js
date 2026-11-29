import { CHORD_INTERVALS } from "./chord-intervals.js";
import { NOTE_TO_SEMITONE } from "./note-to-semitone.js";

/**
 * @typedef {object} ParsedChord
 * @property {string} rootName
 * @property {number} root
 * @property {number[]} pitches
 * @property {number} bass
 * @property {string} quality
 * @property {ParsedChord[]} [chordsInBar]
 */

/**
 * Parses a chord symbol (e.g. "E", "Am7", "B/D#", "G7", "E5")
 * into root MIDI number, constituent pitches, and bass note.
 *
 * @param {string} chordStr
 * @param {number} [baseOctave=4]
 * @returns {ParsedChord}
 */
export function parseChord(chordStr, baseOctave = 4) {
  if (!chordStr || typeof chordStr !== "string") {
    return {
      rootName: "C",
      root: 60,
      pitches: [60, 64, 67],
      bass: 36,
      quality: "major",
    };
  }

  const raw = chordStr.trim();
  const [mainPart, slashBass] = raw.split("/");

  // Regex matches note name (A-G with optional # or b) and quality suffix
  const match = mainPart.match(/^([A-Ga-g][#b]?)(.*)$/);
  if (!match) {
    return {
      rootName: "C",
      root: 60,
      pitches: [60, 64, 67],
      bass: 36,
      quality: "major",
    };
  }

  const rootName = match[1].charAt(0).toUpperCase() + match[1].slice(1);
  const rootSemi = NOTE_TO_SEMITONE[rootName.toUpperCase()] ?? 0;
  const quality = match[2].trim().toLowerCase();

  const intervals = CHORD_INTERVALS[quality] || CHORD_INTERVALS["major"];
  const rootPitch = (baseOctave + 1) * 12 + rootSemi;

  const pitches = intervals.map((interval) => rootPitch + interval);

  let bassPitch;
  if (slashBass) {
    const bassName = slashBass.trim().toUpperCase();
    const bassSemi = NOTE_TO_SEMITONE[bassName] ?? rootSemi;
    bassPitch = 48 + bassSemi; // Bass octave 3 (e.g. D#3 = 51)
  } else {
    bassPitch = 36 + rootSemi; // Bass octave 2 (e.g. E2 = 40, C2 = 36)
  }

  return {
    rootName,
    root: rootPitch,
    pitches,
    bass: bassPitch,
    quality: quality || "major",
  };
}
