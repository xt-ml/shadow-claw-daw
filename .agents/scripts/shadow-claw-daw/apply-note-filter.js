/** @import { DawNote } from "../types.js" */

/**
 * Filter MIDI notes by key range and velocity split zones.
 * Ported from openDAW NoteFilter / Zone device.
 *
 * @param {DawNote[]} notes
 * @param {{ minPitch?: number, maxPitch?: number, minVelocity?: number, maxVelocity?: number }} [options={}]
 * @returns {DawNote[]}
 */
export function applyNoteFilter(notes, options = {}) {
  const minPitch = options.minPitch ?? 0;
  const maxPitch = options.maxPitch ?? 127;
  const minVel = options.minVelocity ?? 0.01;
  const maxVel = options.maxVelocity ?? 1.0;

  return notes.filter((n) => {
    const pitch = n.pitch ?? 60;
    const vel = n.velocity ?? 0.8;
    return (
      pitch >= minPitch && pitch <= maxPitch && vel >= minVel && vel <= maxVel
    );
  });
}
