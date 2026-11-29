/** @import { DawTrack, DawFxDevice } from "../types.js" */

/**
 * @typedef {DawFxDevice & {
 *   minPitch?: number,
 *   maxPitch?: number,
 *   semitones?: number,
 *   octaves?: number,
 *   drive?: number,
 * }} MidiFxDevice
 */

/**
 * @typedef {Partial<DawTrack> & { midiFx?: MidiFxDevice[] }} LiveMidiTrack
 */

/**
 * @typedef {object} LiveMidiNoteEvent
 * @property {number} pitch
 * @property {number} velocity
 */

/**
 * Applies instantaneous track midiFx (notefilter, pitch transpose, velocity drive)
 * to a live incoming MIDI note.
 *
 * @param {LiveMidiTrack | null | undefined} track - Target track with optional midiFx chain
 * @param {LiveMidiNoteEvent | null | undefined} noteEvent - Incoming live MIDI note event
 * @returns {LiveMidiNoteEvent[]} Transformed note events (empty if filtered out)
 */
export function transformLiveMidiNote(track, noteEvent) {
  if (!noteEvent) return [];
  let pitch = Math.max(0, Math.min(127, Math.round(noteEvent.pitch ?? 60)));
  let velocity = Math.max(
    0.01,
    Math.min(1.0, Number(noteEvent.velocity ?? 0.8)),
  );

  const midiFx = Array.isArray(track?.midiFx) ? track.midiFx : [];

  for (const fx of midiFx) {
    if (!fx) continue;
    if (fx.type === "notefilter" || fx.type === "filter") {
      const minP = fx.minPitch ?? 0;
      const maxP = fx.maxPitch ?? 127;
      if (pitch < minP || pitch > maxP) {
        return [];
      }
    } else if (fx.type === "pitch") {
      const offset = (fx.semitones || 0) + (fx.octaves || 0) * 12;
      pitch = Math.max(0, Math.min(127, pitch + offset));
    } else if (fx.type === "velocity") {
      velocity = velocity * (1 + (fx.drive || 0));
      velocity = Math.max(0.01, Math.min(1.0, velocity));
    }
  }

  return [{ pitch, velocity }];
}
