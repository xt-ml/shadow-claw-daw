/** @import { DawNote, DawProject, DawTrack } from "../types.js" */
import { PPQN } from "./ppqn.js";
import { applyChordStrum } from "./apply-chord-strum.js";
import { applyHumanize } from "./apply-humanize.js";
import { applyNoteFilter } from "./apply-note-filter.js";
import { applyZeitgeistGroove } from "./apply-zeitgeist-groove.js";
import { computeProjectTotalPulses } from "./compute-project-total-pulses.js";
import { ppqnToStep } from "./ppqn-to-step.js";

/**
 * Resolves a track's notes through its MIDI FX pipeline, loop repetition, and global swing.
 *
 * @param {DawProject} project
 * @param {DawTrack & { midiFx?: any[] }} track
 * @param {{ loops?: number, bakeMidiFx?: boolean, bakeSwing?: boolean }} [options={}]
 * @returns {Array<DawNote & { locks?: Record<string, any> }>}
 */
export function resolveTrackNotes(
  project,
  track,
  { loops = 1, bakeMidiFx = true, bakeSwing = true } = {},
) {
  const loopCount =
    typeof loops === "number" ? Math.max(1, Math.floor(loops)) : 1;
  const totalPulses = computeProjectTotalPulses(project);
  const swing = bakeSwing ? project.swing || 0 : 0;
  /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
  let trackNotes = track.notes || [];

  if (bakeMidiFx && Array.isArray(track.midiFx) && track.midiFx.length > 0) {
    // 1. Note Filter
    const filterFx = track.midiFx.find(
      (f) => f.type === "notefilter" || f.type === "filter",
    );
    if (filterFx) {
      trackNotes = applyNoteFilter(trackNotes, filterFx);
    }

    // 2. Chord / Strummer
    const chordFx = track.midiFx.find((f) => f.type === "chord");
    if (chordFx && trackNotes.length > 0) {
      trackNotes = applyChordStrum(trackNotes, chordFx);
    }

    // 3. Arpeggiator
    const arpFx = track.midiFx.find((f) => f.type === "arpeggio");
    if (arpFx && trackNotes.length > 0) {
      const ratePulses = Math.max(
        PPQN.SemiQuaver / 2,
        (arpFx.rateSteps || 1) * PPQN.SemiQuaver,
      );
      const octaves = Math.max(1, Math.min(4, arpFx.octaves || 1));
      const basePitches = [...new Set(trackNotes.map((n) => n.pitch))].sort(
        (a, b) => a - b,
      );
      const expandedPitches = [];
      for (let oct = 0; oct < octaves; oct++) {
        for (const p of basePitches) {
          expandedPitches.push(p + oct * 12);
        }
      }
      if (arpFx.mode === "down") expandedPitches.reverse();

      /** @type {DawNote[]} */
      const arpeggiatedNotes = [];
      let stepIdx = 0;
      for (let pos = 0; pos < totalPulses; pos += ratePulses) {
        const held = trackNotes.find(
          (n) => pos >= n.position && pos < n.position + n.duration,
        );
        if (held) {
          const pitch = expandedPitches[stepIdx % expandedPitches.length];
          arpeggiatedNotes.push({
            position: pos,
            duration: Math.round(ratePulses * (arpFx.gate || 0.8)),
            pitch,
            velocity: held.velocity,
          });
          stepIdx++;
        }
      }
      trackNotes = arpeggiatedNotes;
    }

    // 4. Pitch Transpose
    const pitchFx = track.midiFx.find((f) => f.type === "pitch");
    if (pitchFx) {
      const offset = (pitchFx.semitones || 0) + (pitchFx.octaves || 0) * 12;
      trackNotes = trackNotes.map((n) => ({
        ...n,
        pitch: Math.max(0, Math.min(127, n.pitch + offset)),
      }));
    }

    // 5. Velocity Adjust
    const velFx = track.midiFx.find((f) => f.type === "velocity");
    if (velFx) {
      trackNotes = trackNotes.map((n) => {
        let v = n.velocity * (1 + (velFx.drive || 0));
        if (velFx.random) {
          v += (Math.random() * 2 - 1) * velFx.random;
        }
        return { ...n, velocity: Math.max(0.01, Math.min(1.0, v)) };
      });
    }

    // 6. Zeitgeist Groove Engine
    const zeitFx = track.midiFx.find(
      (f) => f.type === "zeitgeist" || f.type === "groove",
    );
    if (zeitFx) {
      trackNotes = applyZeitgeistGroove(trackNotes, zeitFx);
    }

    // 7. Humanizer
    const humanFx = track.midiFx.find((f) => f.type === "humanize");
    if (humanFx) {
      trackNotes = applyHumanize(trackNotes, humanFx);
    }
  }

  /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
  const resolved = [];
  for (let l = 0; l < loopCount; l++) {
    const loopOffset = l * totalPulses;
    for (const note of trackNotes) {
      let pos = loopCount > 1 ? note.position % totalPulses : note.position;
      if (swing > 0) {
        const step = ppqnToStep(pos);
        if (step % 2 === 1) {
          pos += Math.round(swing * PPQN.SemiQuaver);
        }
      }
      resolved.push({
        position: loopOffset + pos,
        duration: note.duration,
        pitch: note.pitch,
        velocity: note.velocity,
        ...(note.locks && typeof note.locks === "object"
          ? { locks: structuredClone(note.locks) }
          : {}),
      });
    }
  }

  return resolved.sort((a, b) => a.position - b.position);
}
