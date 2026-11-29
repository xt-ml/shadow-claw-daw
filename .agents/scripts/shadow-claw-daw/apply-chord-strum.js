/** @import { DawNote } from "../types.js" */
import { CHORD_VOICINGS } from "./chord-voicings.js";
import { PPQN } from "./ppqn.js";

/**
 * Expands notes into multi-voice chords with guitar-style strum delay.
 * Ported from claw-daw & openDAW chord devices.
 *
 * @param {DawNote[]} notes
 * @param {{ type?: string, chordType?: string, strumTicks?: number, direction?: string }} [options={}]
 * @returns {DawNote[]}
 */
export function applyChordStrum(notes, options = {}) {
  const type = String(
    options.type || options.chordType || "triad",
  ).toLowerCase();
  const intervals = CHORD_VOICINGS[type] || CHORD_VOICINGS.triad;
  const strumTicks = Math.max(0, Number(options.strumTicks || 0));
  const direction = String(options.direction || "up").toLowerCase();

  /** @type {DawNote[]} */
  const out = [];
  for (const n of notes) {
    const chordPitches = intervals.map((intv) =>
      Math.max(0, Math.min(127, n.pitch + intv)),
    );
    if (direction === "down") {
      chordPitches.reverse();
    }
    for (let i = 0; i < chordPitches.length; i++) {
      const offset = i * strumTicks;
      out.push({
        ...n,
        pitch: chordPitches[i],
        position: Math.max(0, n.position + offset),
        duration: Math.max(PPQN.SemiQuaver / 2, n.duration - offset),
      });
    }
  }
  return out;
}
