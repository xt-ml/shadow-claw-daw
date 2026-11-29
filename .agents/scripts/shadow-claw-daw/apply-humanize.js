/** @import { DawNote } from "../types.js" */

/**
 * Deterministic humanization adding micro-timing and velocity deviations.
 * Ported from claw-daw/claw_daw/util/groove.py.
 *
 * @param {DawNote[]} notes
 * @param {{ timingTicks?: number, velocity?: number, seed?: number }} [options={}]
 * @returns {DawNote[]}
 */
export function applyHumanize(notes, options = {}) {
  const timingTicks = Math.max(0, Number(options.timingTicks || 0));
  const velJitter = Math.max(0, Number(options.velocity || 0));
  const seed = Number(options.seed ?? 42);

  if (timingTicks === 0 && velJitter === 0) {
    return [...notes];
  }

  let s = (seed ^ 0x6d2b79f5) >>> 0;
  function rnd() {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  }

  return notes.map((n) => {
    const dt = timingTicks > 0 ? Math.round((rnd() * 2 - 1) * timingTicks) : 0;
    const dv = velJitter > 0 ? ((rnd() * 2 - 1) * velJitter) / 127 : 0;

    return {
      ...n,
      position: Math.max(0, n.position + dt),
      velocity: Math.max(0.01, Math.min(1.0, n.velocity + dv)),
    };
  });
}
