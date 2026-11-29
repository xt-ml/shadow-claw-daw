/** @import { DawProject, TimeSignature } from "../types.js" */
/** @import { NormalizedSignatureEntry } from "./get-normalized-signature-map.js" */
import { PPQN } from "./ppqn.js";
import { beatsPerBar } from "./beats-per-bar.js";
import { computeProjectTotalPulses } from "./compute-project-total-pulses.js";
import { getNormalizedSignatureMap } from "./get-normalized-signature-map.js";
import { pitchToName } from "./pitch-to-name.js";
import { pulseToBarBeat } from "./pulse-to-bar-beat.js";

/**
 * @typedef {object} ScoreViewNoteEntry
 * @property {number} bar
 * @property {number} beat
 * @property {string} note
 * @property {number} pitch
 * @property {string} dur
 * @property {number} vel
 */

/**
 * Converts a DAW project into a compact human-readable score view grouped by track with bar:beat positions.
 *
 * @param {DawProject | Record<string, any>} project
 * @returns {{
 *   timebase: {
 *     ppqnPerQuarter: number,
 *     beatsPerBar: number,
 *     stepsPerBar: number,
 *     lengthBars: number,
 *     signature: TimeSignature,
 *     signatureMap?: NormalizedSignatureEntry[],
 *     totalPulses: number,
 *     bpm: number
 *   },
 *   title: string | undefined,
 *   tracks: Array<{
 *     id: string,
 *     name: string,
 *     kind: string,
 *     instrument: string,
 *     noteCount: number,
 *     score: ScoreViewNoteEntry[]
 *   }>
 * }}
 */
export function projectToScoreView(project) {
  const signature = project.signature || [4, 4];
  const projLike = /** @type {Partial<DawProject>} */ (project);
  const sigMap = getNormalizedSignatureMap(projLike);
  const bpBar = beatsPerBar(signature);
  const totalPulses = computeProjectTotalPulses(projLike);

  const timebase = {
    ppqnPerQuarter: PPQN.Quarter,
    beatsPerBar: bpBar,
    stepsPerBar: bpBar * 4,
    lengthBars: project.lengthBars || 1,
    signature,
    ...(sigMap.length > 1 ? { signatureMap: sigMap } : {}),
    totalPulses,
    bpm: project.bpm || 120,
  };

  const tracks = (project.tracks || []).map((trk) => {
    const score = (trk.notes || []).map((n) => {
      const pos = n.position || 0;
      const { bar, beat, beatOffset, barPulseCount } = pulseToBarBeat(
        pos,
        projLike,
      );

      let durLabel = `${n.duration}p`;
      if (n.duration === barPulseCount) durLabel = "1 bar";
      else if (n.duration === PPQN.Quarter) durLabel = "1/4";
      else if (n.duration === PPQN.DottedQuarter) durLabel = "3/8";
      else if (n.duration === PPQN.Eighth) durLabel = "1/8";
      else if (n.duration === PPQN.DottedEighth) durLabel = "1/8.";
      else if (n.duration === PPQN.SemiQuaver) durLabel = "1/16";
      else if (n.duration === PPQN.ThirtySecond) durLabel = "1/32";
      else if (n.duration === PPQN.TripletEighth) durLabel = "1/8t";
      else if (n.duration === PPQN.TripletQuarter) durLabel = "1/4t";
      else if (n.duration === PPQN.Half) durLabel = "1/2";
      else if (n.duration === PPQN.DottedHalf) durLabel = "1/2.";

      return {
        bar,
        beat:
          beatOffset > 0
            ? parseFloat((beat + beatOffset / PPQN.Quarter).toFixed(2))
            : beat,
        note: pitchToName(n.pitch, trk.kind),
        pitch: n.pitch,
        dur: durLabel,
        vel: parseFloat((n.velocity ?? 0.8).toFixed(2)),
      };
    });

    return {
      id: trk.id,
      name: trk.name,
      kind: trk.kind,
      instrument: trk.instrument || trk.kind,
      noteCount: trk.notes ? trk.notes.length : 0,
      score,
    };
  });

  return {
    timebase,
    title: project.name || /** @type {Record<string, any>} */ (project).title,
    tracks,
  };
}
