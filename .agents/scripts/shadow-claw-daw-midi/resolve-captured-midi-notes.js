/** @import { DawNote } from "../types.js" */
import { MIN_CAPTURED_NOTE_DURATION } from "./min-captured-note-duration.js";
import { PPQN } from "../shadow-claw-daw/ppqn.js";

/**
 * @typedef {object} CapturedMidiNoteEvent
 * @property {"on" | "off"} type
 * @property {number} pitch
 * @property {number} [velocity]
 * @property {number} [timeMs]
 * @property {number} [timestampMs]
 * @property {number} [ppqn]
 */

/**
 * @typedef {object} ResolveCapturedMidiNotesOptions
 * @property {"stopped" | "playing"} [mode="stopped"]
 * @property {number} [bpm=120]
 * @property {number} [anchorPpqn=0]
 * @property {number} [commitPpqn]
 * @property {number} [commitTimeMs]
 */

/**
 * Resolves raw buffered MIDI note-on/note-off events into ShadowClaw DAW note objects.
 * Supports Scenario 1 (stopped: millisecond deltas converted to PPQN) and
 * Scenario 2 (playing/recording: direct PPQN timestamps).
 *
 * @param {CapturedMidiNoteEvent[]} [events=[]] - Captured live MIDI note-on/note-off events
 * @param {ResolveCapturedMidiNotesOptions} [options={}] - Resolution options
 * @returns {DawNote[]} Resolved DAW notes sorted by position
 */
export function resolveCapturedMidiNotes(events = [], options = {}) {
  if (!Array.isArray(events) || events.length === 0) return [];
  const mode = options.mode === "playing" ? "playing" : "stopped";
  const bpm = Math.max(20, Number(options.bpm || 120));
  const anchorPpqn = Math.max(0, Math.round(Number(options.anchorPpqn || 0)));
  const ppqnQuarter = PPQN.Quarter || 960;

  /** @type {number} */
  let segmentAnchorPpqn = anchorPpqn;
  let segmentOriginTimeMs = 0;
  /** @type {number | null} */
  let lastEventPpqn = null;

  if (mode === "stopped") {
    const firstOn = events.find((e) => e.type === "on");
    if (!firstOn) return [];
    segmentOriginTimeMs = Number(firstOn.timeMs ?? firstOn.timestampMs ?? 0);
    if (firstOn.ppqn !== undefined) {
      const roundedPpqn = Math.round(firstOn.ppqn);
      lastEventPpqn = roundedPpqn;
      segmentAnchorPpqn = roundedPpqn;
    }
  }

  /**
   * @param {number} timeMs
   * @param {number} [segAnchor=segmentAnchorPpqn]
   * @param {number} [segOrigin=segmentOriginTimeMs]
   * @returns {number}
   */
  const msToPpqn = (
    timeMs,
    segAnchor = segmentAnchorPpqn,
    segOrigin = segmentOriginTimeMs,
  ) =>
    segAnchor +
    Math.round(
      ((((Number(timeMs) - segOrigin) / 1000) * bpm) / 60) * ppqnQuarter,
    );

  /** @type {Map<number, { position: number, velocity: number, segAnchor: number, segOrigin: number }>} */
  const openNotes = new Map();
  /** @type {DawNote[]} */
  const resolved = [];

  for (const ev of events) {
    if (!ev) continue;
    const evTimeMs = Number(ev.timeMs ?? ev.timestampMs ?? 0);
    if (ev.type === "on") {
      if (mode === "stopped" && ev.ppqn !== undefined) {
        const evPpqn = Math.round(ev.ppqn);
        if (lastEventPpqn === null || evPpqn !== lastEventPpqn) {
          lastEventPpqn = evPpqn;
          segmentAnchorPpqn = evPpqn;
          segmentOriginTimeMs = evTimeMs;
        }
      }
      const pos =
        mode === "playing"
          ? Math.round(ev.ppqn ?? 0)
          : msToPpqn(evTimeMs, segmentAnchorPpqn, segmentOriginTimeMs);
      openNotes.set(ev.pitch, {
        position: Math.max(0, pos),
        velocity: Math.max(0.01, Math.min(1.0, Number(ev.velocity ?? 0.8))),
        segAnchor: segmentAnchorPpqn,
        segOrigin: segmentOriginTimeMs,
      });
    } else if (ev.type === "off") {
      const open = openNotes.get(ev.pitch);
      if (!open) continue;
      openNotes.delete(ev.pitch);
      const endPos =
        mode === "playing"
          ? Math.round(ev.ppqn ?? open.position)
          : msToPpqn(evTimeMs, open.segAnchor, open.segOrigin);
      const duration = Math.max(
        MIN_CAPTURED_NOTE_DURATION,
        endPos - open.position,
      );
      resolved.push({
        position: open.position,
        duration,
        pitch: ev.pitch,
        velocity: open.velocity,
      });
    }
  }

  // Truncate any still-held notes at commit time
  const commitEndFallback =
    mode === "playing"
      ? Math.round(options.commitPpqn ?? anchorPpqn)
      : msToPpqn(options.commitTimeMs ?? segmentOriginTimeMs);

  for (const [pitch, open] of openNotes.entries()) {
    const duration = Math.max(
      MIN_CAPTURED_NOTE_DURATION,
      commitEndFallback - open.position,
    );
    resolved.push({
      position: open.position,
      duration,
      pitch,
      velocity: open.velocity,
    });
  }

  return resolved.sort((a, b) => a.position - b.position);
}
