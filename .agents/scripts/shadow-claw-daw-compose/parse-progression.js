/** @import { ParsedChord } from "./parse-chord.js" */
import { parseChord } from "./parse-chord.js";

/**
 * Parses a chord progression string (bar-delimited or space-separated)
 * into an array of chord definitions. Supports multiple chords per bar (e.g. "F Bb | C Bb").
 *
 * @param {string} progStr
 * @param {number} [baseOctave=4]
 * @returns {ParsedChord[]}
 */
export function parseProgression(progStr, baseOctave = 4) {
  if (!progStr || typeof progStr !== "string") {
    const defaultChord = parseChord("C", baseOctave);
    defaultChord.chordsInBar = [defaultChord];
    return [defaultChord];
  }

  let tokens;
  if (progStr.includes("|")) {
    tokens = progStr.split("|");
  } else if (progStr.includes("-")) {
    tokens = progStr.split("-");
  } else {
    tokens = progStr.split(/\s+/);
  }

  const cleaned = tokens.map((t) => t.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    const defaultChord = parseChord("C", baseOctave);
    defaultChord.chordsInBar = [defaultChord];
    return [defaultChord];
  }

  return cleaned.map((barText) => {
    const chordTokens = barText.split(/\s+/).filter(Boolean);
    if (chordTokens.length > 1) {
      const parsedChords = chordTokens.map((c) => parseChord(c, baseOctave));
      const primary = { ...parsedChords[0] };
      primary.chordsInBar = parsedChords;
      return primary;
    }
    const single = parseChord(barText, baseOctave);
    single.chordsInBar = [single];
    return single;
  });
}
