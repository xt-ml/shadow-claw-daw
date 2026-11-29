/** @import { DawNote, TimeSignature } from "../types.js" */
import { PPQN } from "./ppqn.js";
import { beatsPerBar } from "./beats-per-bar.js";
import { parseDuration } from "./parse-duration.js";
import { parsePitch } from "./parse-pitch.js";
import { stepToPpqn } from "./step-to-ppqn.js";

/**
 * Converts flexible note inputs (in `ppqn`, `steps`, `beats`, or `bars` units)
 * into canonical PPQN {@link DawNote} objects with normalized `[0, 1]` velocity.
 *
 * @param {"ppqn" | "steps" | "beats" | "bars" | string} units
 * @param {Array<Record<string, any>>} notes
 * @param {TimeSignature} [signature=[4, 4]]
 * @returns {DawNote[]}
 */
export function normalizeNotes(units, notes, signature = [4, 4]) {
  if (!Array.isArray(notes)) return [];
  const bpBar = beatsPerBar(signature);
  const barPulseCount = Math.round(bpBar * PPQN.Quarter);

  return notes.map((item) => {
    let position = 0;
    /** @type {number} */
    let duration = PPQN.SemiQuaver;

    if (units === "steps") {
      position = stepToPpqn(item.step ?? 0);
      duration =
        item.durationSteps !== undefined
          ? stepToPpqn(item.durationSteps)
          : item.dur !== undefined
            ? parseDuration(item.dur)
            : PPQN.SemiQuaver;
    } else if (units === "beats") {
      position = Math.round((item.beat ?? 0) * PPQN.Quarter);
      duration =
        item.durationBeats !== undefined
          ? Math.round(item.durationBeats * PPQN.Quarter)
          : item.dur !== undefined
            ? parseDuration(item.dur)
            : Math.round(0.25 * PPQN.Quarter);
    } else if (units === "bars" || item.bar !== undefined) {
      const barNum = item.bar !== undefined ? Number(item.bar) : 1;
      const barIdx = barNum >= 1 ? barNum - 1 : barNum;
      const beatNum = item.beat !== undefined ? Number(item.beat) : 1;
      const beatIdx = barNum >= 1 && beatNum >= 1 ? beatNum - 1 : beatNum;
      position = Math.round(barIdx * barPulseCount + beatIdx * PPQN.Quarter);
      duration =
        item.dur !== undefined
          ? parseDuration(item.dur)
          : item.duration !== undefined
            ? parseDuration(item.duration)
            : PPQN.SemiQuaver;
    } else {
      position = Math.round(item.position ?? 0);
      duration =
        item.dur !== undefined
          ? parseDuration(item.dur)
          : parseDuration(item.duration ?? PPQN.SemiQuaver);
    }

    const rawPitch = item.pitch !== undefined ? item.pitch : item.note;
    const pitch = parsePitch(rawPitch);

    let rawVelocity =
      item.velocity !== undefined
        ? Number(item.velocity)
        : item.vel !== undefined
          ? Number(item.vel)
          : 0.8;
    // Canonical velocity handling: if velocity is in legacy MIDI range > 1, rescale / 127
    if (rawVelocity > 1) {
      rawVelocity = rawVelocity / 127;
    }
    const velocity = Math.max(0, Math.min(1, rawVelocity));

    return { position, duration, pitch, velocity };
  });
}
