/** @import { DawNote, DawProject, DawTrack } from "../types.js" */
import { computeProjectTotalPulses } from "./compute-project-total-pulses.js";
import { resolveTrackNotes } from "./resolve-track-notes.js";

/**
 * @typedef {DawNote & { locks?: Record<string, any> }} ResolvedDawNote
 */

/**
 * @typedef {object} ScheduledTrackEvent
 * @property {string} trackId
 * @property {string} trackKind
 * @property {string} trackInstrument
 * @property {Record<string, any>} trackParams
 * @property {number} trackVolume
 * @property {number} trackPan
 * @property {number} position
 * @property {ResolvedDawNote} note
 */

/**
 * @type {WeakMap<object, {
 *   notesRef: DawNote[],
 *   notesLen: number,
 *   midiFxRef: any,
 *   swing: number,
 *   totalPulses: number,
 *   isLooping: boolean,
 *   notes: ResolvedDawNote[]
 * }>}
 */
const RESOLVED_TRACK_CACHE = new WeakMap();

/**
 * Binary-searches sorted notes for the first index with `position >= targetPos`.
 *
 * @param {ResolvedDawNote[]} notes
 * @param {number} targetPos
 * @returns {number}
 */
function lowerBoundNotePos(notes, targetPos) {
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (notes[mid].position < targetPos) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Resolves and caches MIDI-FX-processed and swing-baked notes for a track.
 *
 * @param {DawProject} project
 * @param {DawTrack & { midiFx?: any[] }} track
 * @param {number} totalPulses
 * @param {boolean} isLooping
 * @returns {ResolvedDawNote[]}
 */
function getCachedPlaybackNotes(project, track, totalPulses, isLooping) {
  const swing = project.swing || 0;
  const notesRef = track.notes;
  const cacheKey = Array.isArray(notesRef) ? notesRef : track;
  const notesLen = notesRef ? notesRef.length : 0;
  const midiFxRef = track.midiFx;
  const cached = RESOLVED_TRACK_CACHE.get(cacheKey);
  if (
    cached &&
    cached.notesRef === notesRef &&
    cached.notesLen === notesLen &&
    cached.midiFxRef === midiFxRef &&
    cached.swing === swing &&
    cached.totalPulses === totalPulses &&
    cached.isLooping === isLooping
  ) {
    return cached.notes;
  }

  let resolved = resolveTrackNotes(project, track, {
    loops: 1,
    bakeMidiFx: true,
    bakeSwing: true,
  });

  if (isLooping) {
    let needsResort = false;
    const wrapped = resolved.map((n) => {
      if (n.position >= totalPulses || n.position < 0) {
        needsResort = true;
        return {
          ...n,
          position: ((n.position % totalPulses) + totalPulses) % totalPulses,
        };
      }
      return n;
    });
    if (needsResort) {
      wrapped.sort((a, b) => a.position - b.position);
    }
    resolved = wrapped;
  }

  RESOLVED_TRACK_CACHE.set(cacheKey, {
    notesRef,
    notesLen,
    midiFxRef,
    swing,
    totalPulses,
    isLooping,
    notes: resolved,
  });
  return resolved;
}

/**
 * Collects all scheduled playback note events across active tracks within `[fromPpqn, toPpqn)`.
 * Handles wrap-around ranges when `fromPpqn > toPpqn`.
 *
 * @param {DawProject} project
 * @param {number} fromPpqn
 * @param {number} toPpqn
 * @returns {ScheduledTrackEvent[]}
 */
export function computeEventsInRange(project, fromPpqn, toPpqn) {
  const totalPulses = computeProjectTotalPulses(project);
  const isLooping = project.loop ? project.loop.enabled !== false : true;
  /** @type {ScheduledTrackEvent[]} */
  const events = [];
  const hasSolo = project.tracks.some((t) => t.solo);

  /**
   * @param {DawTrack & { midiFx?: any[] }} track
   * @param {ResolvedDawNote[]} notes
   * @param {number} start
   * @param {number} end
   */
  const pushSlice = (track, notes, start, end) => {
    let idx = lowerBoundNotePos(notes, start);
    const len = notes.length;
    while (idx < len) {
      const note = notes[idx];
      if (note.position >= end) break;
      events.push({
        trackId: track.id,
        trackKind: track.kind,
        trackInstrument:
          track.instrument || track.params?.instrument || track.kind,
        trackParams:
          note.locks && typeof note.locks === "object"
            ? { ...(track.params || {}), ...note.locks }
            : track.params,
        trackVolume: track.volume,
        trackPan: track.pan,
        position: note.position,
        note,
      });
      idx++;
    }
  };

  for (const track of project.tracks) {
    if (track.mute) continue;
    if (hasSolo && !track.solo) continue;

    const resolvedNotes = getCachedPlaybackNotes(
      project,
      track,
      totalPulses,
      isLooping,
    );

    if (fromPpqn <= toPpqn) {
      pushSlice(track, resolvedNotes, fromPpqn, toPpqn);
    } else {
      // wrapped range (e.g. from 3800 to 200)
      pushSlice(track, resolvedNotes, fromPpqn, Infinity);
      pushSlice(track, resolvedNotes, 0, toPpqn);
    }
  }

  if (events.length > 1) {
    events.sort((a, b) => a.position - b.position);
  }
  return events;
}
