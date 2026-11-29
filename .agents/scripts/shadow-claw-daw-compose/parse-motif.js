import { NOTE_TO_SEMITONE } from "./note-to-semitone.js";
import { PPQN } from "../shadow-claw-daw/ppqn.js";

/**
 * @typedef {object} MotifNote
 * @property {number} relPulse
 * @property {number} pitch
 * @property {number} duration
 * @property {number} velocity
 */

/**
 * Parses a space-separated melodic/bass motif string (e.g. `"C4:8 E4:8 r:4 G4:2"`)
 * into relative-pulse motif notes.
 *
 * @param {string} motifStr
 * @param {number} [defaultOctave=4]
 * @returns {MotifNote[]}
 */
export function parseMotif(motifStr, defaultOctave = 4) {
  if (!motifStr || typeof motifStr !== "string") return [];
  const tokens = motifStr.trim().split(/\s+/);
  /** @type {MotifNote[]} */
  const notes = [];
  let relPulse = 0;

  for (const token of tokens) {
    const [notePart, durPart] = token.split(":");
    /** @type {number} */
    let durTicks = PPQN.Quarter;
    if (durPart) {
      const dp = durPart.toLowerCase();
      if (dp === "32")
        durTicks = Math.round(PPQN.Quarter / 8); // 120
      else if (dp === "16")
        durTicks = PPQN.SemiQuaver; // 240
      else if (dp === "16." || dp === "ds")
        durTicks = Math.round(PPQN.SemiQuaver * 1.5); // 360
      else if (dp === "8")
        durTicks = Math.round(PPQN.Quarter / 2); // 480
      else if (dp === "8." || dp === "de")
        durTicks = Math.round(PPQN.Quarter * 0.75); // 720
      else if (dp === "4" || dp === "q")
        durTicks = PPQN.Quarter; // 960
      else if (dp === "4." || dp === "dq")
        durTicks = Math.round(PPQN.Quarter * 1.5); // 1440
      else if (dp === "2" || dp === "h")
        durTicks = PPQN.Quarter * 2; // 1920
      else if (dp === "2." || dp === "dh")
        durTicks = PPQN.Quarter * 3; // 2880
      else if (dp === "1" || dp === "w")
        durTicks = PPQN.Bar; // 3840
      else if (dp.endsWith("t")) {
        const base = parseInt(dp, 10);
        if (base === 4)
          durTicks = Math.round((PPQN.Quarter * 2) / 3); // 640
        else if (base === 8)
          durTicks = Math.round(PPQN.Quarter / 3); // 320
        else if (base === 16) durTicks = Math.round(PPQN.Quarter / 6); // 160
      } else if (!isNaN(Number(dp))) {
        const num = Number(dp);
        if (num > 16) durTicks = num;
      }
    }

    if (
      notePart.toLowerCase() === "r" ||
      notePart === "_" ||
      notePart.toLowerCase() === "rest"
    ) {
      relPulse += durTicks;
      continue;
    }

    const match = notePart.match(/^([A-Ga-g][#b]?)([0-8])?$/);
    if (!match) {
      if (!isNaN(Number(notePart))) {
        const pitch = Number(notePart);
        notes.push({
          relPulse,
          pitch,
          duration: durTicks,
          velocity: 0.85,
        });
        relPulse += durTicks;
      }
      continue;
    }

    const noteName =
      match[1].charAt(0).toUpperCase() + match[1].slice(1).toUpperCase();
    const oct = match[2] !== undefined ? parseInt(match[2], 10) : defaultOctave;
    const semi = NOTE_TO_SEMITONE[noteName] ?? 0;
    const pitch = (oct + 1) * 12 + semi;

    notes.push({
      relPulse,
      pitch,
      duration: durTicks,
      velocity: 0.85,
    });
    relPulse += durTicks;
  }
  return notes;
}
