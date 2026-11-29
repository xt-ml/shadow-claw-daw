/** @import { ApplyCommandResult, DawAudioClip, DawLabel, DawProject } from "../types.js" */
import { FX_SCHEMAS } from "../shadow-claw-daw-schema/fx-schemas.js";
import { INSTRUMENT_PRESETS } from "../shadow-claw-daw-presets/instrument-presets.js";
import { INSTRUMENT_SCHEMAS } from "../shadow-claw-daw-schema/instrument-schemas.js";
import { MASTER_SCHEMA } from "../shadow-claw-daw-schema/master-schema.js";
import { MAX_BPM } from "../shadow-claw-daw-schema/max-bpm.js";
import { MIDI_CONTROLLER_PRESETS } from "./midi-controller-presets.js";
import { MIN_BPM } from "../shadow-claw-daw-schema/min-bpm.js";
import { PPQN } from "./ppqn.js";
import { RESERVED_MIDI_CCS } from "./reserved-midi-ccs.js";
import { SYNTH_PARAM_SCHEMA } from "../shadow-claw-daw-schema/synth-param-schema.js";
import { TRACK_MIX_SCHEMA } from "../shadow-claw-daw-schema/track-mix-schema.js";
import { TRANSPORT_SCHEMA } from "../shadow-claw-daw-schema/transport-schema.js";
import { analyzeAudioBuffer } from "../shadow-claw-daw-dsp/analyze-audio-buffer.js";
import { beatsPerBar } from "./beats-per-bar.js";
import { compileSong } from "../shadow-claw-daw-compose/compile-song.js";
import { createProject } from "./create-project.js";
import { ensureProjectCoversPulses } from "./ensure-project-covers-pulses.js";
import { evaluateGainPointsAt } from "./evaluate-gain-points-at.js";
import { getDefaultParams } from "../shadow-claw-daw-schema/get-default-params.js";
import { normalizeFadeType } from "./normalize-fade-type.js";
import { normalizeFxParams } from "../shadow-claw-daw-schema/normalize-fx-params.js";
import { normalizeGainEnvelope } from "./normalize-gain-envelope.js";
import { normalizeNotes } from "./normalize-notes.js";
import { normalizeSignature } from "./normalize-signature.js";
import { parsePitch } from "./parse-pitch.js";
import { ppqnToStep } from "./ppqn-to-step.js";
import { processTrackOfflineFx } from "../shadow-claw-daw-dsp/process-track-offline-fx.js";
import { pulsesToSeconds } from "./pulses-to-seconds.js";
import { resolveMidiMappingDefaults } from "./resolve-midi-mapping-defaults.js";
import { stepToPpqn } from "./step-to-ppqn.js";
import { validateAndFilterParams } from "../shadow-claw-daw-schema/validate-and-filter-params.js";
import { validateProject } from "./validate-project.js";

/**
 * Returns whether two MIDI channel specs (`"omni"` or `0..15`) can collide.
 *
 * @param {string | number | null | undefined} a
 * @param {string | number | null | undefined} b
 * @returns {boolean}
 */
function channelsOverlap(a, b) {
  const ca = a === undefined || a === null || a === "" ? "omni" : a;
  const cb = b === undefined || b === null || b === "" ? "omni" : b;
  return ca === "omni" || cb === "omni" || Number(ca) === Number(cb);
}

/**
 * Inserts or updates a MIDI Learn CC mapping on the project and reports any CC conflicts.
 *
 * @param {Record<string, any>} project
 * @param {Record<string, any>} [params={}]
 * @returns {{ mapping: Record<string, any>, warnings: string[] }}
 */
function upsertMidiLearnMapping(project, params = {}) {
  if (!Array.isArray(project.midiMappings)) project.midiMappings = [];
  const resolved = resolveMidiMappingDefaults(
    params,
    /** @type {DawProject} */ (project),
  );
  const deviceId = params.deviceId ?? null;
  const channel =
    params.channel === undefined ||
    params.channel === null ||
    params.channel === ""
      ? 0
      : params.channel;
  const cc = Number(params.cc ?? 0);

  let existingIdx = -1;
  if (params.id) {
    existingIdx = project.midiMappings.findIndex((m) => m.id === params.id);
  }
  if (existingIdx === -1) {
    existingIdx = project.midiMappings.findIndex(
      (/** @type {Record<string, any>} */ m) =>
        Number(m.cc) === cc &&
        String(m.channel ?? "omni") === String(channel ?? "omni") &&
        (m.deviceId || null) === (deviceId || null) &&
        m.trackId === resolved.trackId &&
        m.param === resolved.param,
    );
  }
  if (existingIdx === -1 && params.replaceTarget) {
    existingIdx = project.midiMappings.findIndex(
      (m) => m.trackId === resolved.trackId && m.param === resolved.param,
    );
  }

  const id =
    params.id ||
    (existingIdx >= 0
      ? project.midiMappings[existingIdx].id
      : `map_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);

  const mapping = {
    id,
    deviceId,
    channel,
    cc,
    trackId: resolved.trackId,
    param: resolved.param,
    min: resolved.min,
    max: resolved.max,
    scaling: resolved.scaling,
    mode: resolved.mode,
  };

  if (existingIdx >= 0) {
    project.midiMappings[existingIdx] = mapping;
  } else {
    project.midiMappings.push(mapping);
  }

  const warnings = [];
  if (RESERVED_MIDI_CCS[cc]) {
    warnings.push(
      `CC ${cc} is reserved for ${RESERVED_MIDI_CCS[cc]} and may trigger built-in MIDI behavior.`,
    );
  }
  const conflicts = project.midiMappings.filter(
    (m) =>
      m.id !== id && Number(m.cc) === cc && channelsOverlap(m.channel, channel),
  );
  if (conflicts.length > 0) {
    warnings.push(
      `CC ${cc} (${channel === "omni" ? "omni" : `ch ${channel}`}) conflicts with ${conflicts.length} existing mapping(s).`,
    );
  }

  return { mapping, warnings };
}

/**
 * Generates a unique audio clip ID.
 *
 * @returns {string}
 */
function makeClipId() {
  return `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Generates a unique label ID.
 *
 * @returns {string}
 */
function makeLabelId() {
  return `lbl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
/**
 * Normalizes a label object, falling back to an existing label or default values.
 *
 * @param {Record<string, any>} [raw={}]
 * @param {DawLabel | Record<string, any> | null} [existing=null]
 * @returns {DawLabel}
 */
function normalizeLabel(raw = {}, existing = null) {
  const startBeat = Math.max(
    0,
    Number(
      raw.startBeat !== undefined ? raw.startBeat : (existing?.startBeat ?? 0),
    ) || 0,
  );
  const rawEnd =
    raw.endBeat !== undefined
      ? Number(raw.endBeat)
      : existing?.endBeat !== undefined
        ? Number(existing.endBeat)
        : startBeat;
  const endBeat = Math.max(
    startBeat,
    Number.isFinite(rawEnd) ? rawEnd : startBeat,
  );
  /** @type {DawLabel} */
  const label = {
    id: String(raw.id || existing?.id || makeLabelId()),
    title: String(
      raw.title !== undefined ? raw.title : (existing?.title ?? "Label"),
    ),
    startBeat: Number(startBeat.toFixed(6)),
    endBeat: Number(endBeat.toFixed(6)),
  };
  const lowFreq =
    raw.lowFrequency !== undefined ? raw.lowFrequency : existing?.lowFrequency;
  if (
    lowFreq !== undefined &&
    lowFreq !== null &&
    Number.isFinite(Number(lowFreq))
  ) {
    label.lowFrequency = Math.max(0, Number(lowFreq));
  }
  const highFreq =
    raw.highFrequency !== undefined
      ? raw.highFrequency
      : existing?.highFrequency;
  if (
    highFreq !== undefined &&
    highFreq !== null &&
    Number.isFinite(Number(highFreq))
  ) {
    label.highFrequency = Math.max(0, Number(highFreq));
  }
  const color = raw.color !== undefined ? raw.color : existing?.color;
  if (color) {
    label.color = String(color);
  }
  return label;
}

/**
 * Splits a single audio clip at the given beat position, updating fades and gain envelopes.
 *
 * @param {DawAudioClip} clip
 * @param {number} splitBeat
 * @param {number} [bpm=120]
 * @returns {[DawAudioClip, DawAudioClip]}
 */
function splitSingleAudioClip(clip, splitBeat, bpm = 120) {
  const clipStart = Number(clip.time || 0);
  const clipDur = Number(clip.duration || 4);
  const clipEnd = clipStart + clipDur;
  const secPerBeat = 60 / (bpm || 120);
  const leftDurBeats = splitBeat - clipStart;
  const rightDurBeats = clipEnd - splitBeat;
  const splitRelSec = leftDurBeats * secPerBeat;
  const leftDurSec = splitRelSec;
  const rightDurSec = rightDurBeats * secPerBeat;

  const leftClip = structuredClone(clip);
  leftClip.duration = Number(leftDurBeats.toFixed(6));
  leftClip.fadeOut = 0;
  if (leftClip.fadeIn !== undefined) {
    leftClip.fadeIn = Math.min(leftClip.fadeIn, leftDurSec);
  }

  const rightClip = structuredClone(clip);
  rightClip.id = makeClipId();
  rightClip.time = Number(splitBeat.toFixed(6));
  rightClip.duration = Number(rightDurBeats.toFixed(6));
  rightClip.offset = Number(
    (Number(clip.offset || 0) + splitRelSec).toFixed(6),
  );
  rightClip.fadeIn = 0;
  if (rightClip.fadeOut !== undefined) {
    rightClip.fadeOut = Math.min(rightClip.fadeOut, rightDurSec);
  }

  if (Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0) {
    const boundaryVal = evaluateGainPointsAt(clip.gainEnvelope, splitRelSec);
    const leftEnv = clip.gainEnvelope
      .filter((pt) => pt.time < splitRelSec - 1e-6)
      .map((pt) => ({ ...pt }));
    leftEnv.push({
      time: Number(splitRelSec.toFixed(6)),
      value: boundaryVal,
    });
    leftClip.gainEnvelope = normalizeGainEnvelope(leftEnv, leftDurSec);

    const rightEnv = [
      { time: 0, value: boundaryVal },
      ...clip.gainEnvelope
        .filter((pt) => pt.time > splitRelSec + 1e-6)
        .map((pt) => ({
          time: Number((pt.time - splitRelSec).toFixed(6)),
          value: pt.value,
        })),
    ];
    rightClip.gainEnvelope = normalizeGainEnvelope(rightEnv, rightDurSec);
  }

  return [leftClip, rightClip];
}
/**
 * Applies a transactional DAW command to a project snapshot and returns the updated project and result metadata.
 *
 * @param {DawProject} project
 * @param {string} name
 * @param {Record<string, any>} [params={}]
 * @returns {ApplyCommandResult}
 */
export function applyCommand(project, name, params = {}) {
  /** @type {any} */
  const next = structuredClone(project);

  switch (name) {
    case "new_project": {
      const template = params.template || "empty";
      const created = createProject(template);
      if (params.name) created.name = String(params.name);
      if (params.bpm !== undefined && Number.isFinite(Number(params.bpm))) {
        created.bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, Number(params.bpm)));
      }

      let seededTracks = [];
      let totalNotes = 0;
      if (Array.isArray(created.tracks) && created.tracks.length > 0) {
        for (const trk of created.tracks) {
          const count = Array.isArray(trk.notes) ? trk.notes.length : 0;
          totalNotes += count;
          seededTracks.push({
            id: trk.id,
            name: trk.name,
            kind: trk.kind,
            noteCount: count,
            preset:
              /** @type {Record<string, any>} */ (trk).preset ||
              trk.params?.preset ||
              null,
          });
        }
      }

      if (params.clear) {
        for (const trk of created.tracks) {
          trk.notes = [];
        }
      }

      const warning =
        totalNotes > 0 && !params.clear
          ? `Template '${template}' seeded ${totalNotes} notes across ${seededTracks.length} tracks. Use clear: true or scdaw_clear_project_notes to start with blank tracks.`
          : undefined;

      return {
        project: created,
        result: {
          ok: true,
          name: created.name,
          template,
          trackCount: created.tracks.length,
          seededTracks,
          warning,
        },
      };
    }

    case "clear_project_notes": {
      let clearedNotesCount = 0;
      if (Array.isArray(next.tracks)) {
        for (const trk of next.tracks) {
          if (Array.isArray(trk.notes)) {
            clearedNotesCount += trk.notes.length;
            trk.notes = [];
          }
        }
      }
      return {
        project: next,
        result: {
          ok: true,
          clearedNotesCount,
          trackCount: next.tracks?.length || 0,
        },
      };
    }

    case "compose_song": {
      const composed = compileSong(params);
      const val = validateProject(composed);
      if (!val.valid) {
        throw new Error(
          `Failed to compile valid song: ${val.errors.join(", ")}`,
        );
      }
      return {
        project: composed,
        result: {
          ok: true,
          name: composed.name,
          bpm: composed.bpm,
          lengthBars: composed.lengthBars,
          trackCount: composed.tracks.length,
          tracks: composed.tracks.map((t) => ({
            id: t.id,
            name: t.name,
            kind: t.kind,
            noteCount: t.notes.length,
          })),
        },
      };
    }

    case "describe_arrangement": {
      const p = next;
      const bpBar = beatsPerBar(p.signature || [4, 4]);
      const barPulseCount = Math.round(bpBar * PPQN.Quarter);
      const totalPulses = (p.lengthBars || 1) * barPulseCount;

      const trackSummaries = (p.tracks || []).map((t) => {
        const noteCount = t.notes ? t.notes.length : 0;
        const clipCount = t.audioClips ? t.audioClips.length : 0;
        return `- Track '${t.name}' (id: ${t.id}, kind: ${t.kind}, instrument: ${t.instrument || t.kind}): ${noteCount} notes, ${clipCount} audio clips, volume: ${t.volume}, pan: ${t.pan}`;
      });

      const summary = [
        `Song: "${p.name || "Untitled"}"`,
        `Tempo: ${p.bpm} BPM | Time Signature: ${(p.signature || [4, 4]).join("/")} | Length: ${p.lengthBars || 1} bars`,
        `Loop Region: ${p.loop?.enabled ? `Enabled (${p.loop.startPulse || 0} to ${p.loop.endPulse || totalPulses} pulses)` : "Off (linear playback)"}`,
        `Tracks (${(p.tracks || []).length}):`,
        ...trackSummaries,
      ].join("\n");

      return {
        project: next,
        result: {
          ok: true,
          summary,
          lengthBars: p.lengthBars,
          bpm: p.bpm,
          trackCount: p.tracks.length,
        },
      };
    }

    case "load_project": {
      const candidate = params.project;
      const val = validateProject(candidate);
      if (!val.valid) {
        throw new Error(`Invalid project: ${val.errors.join(", ")}`);
      }
      return { project: candidate, result: { ok: true, name: candidate.name } };
    }

    case "set_transport": {
      if (params.bpm !== undefined && Number.isFinite(Number(params.bpm)))
        next.bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, Number(params.bpm)));
      if (params.signature !== undefined)
        next.signature = normalizeSignature(params.signature);
      if (params.lengthBars !== undefined)
        next.lengthBars = Math.max(
          1,
          Math.min(512, Math.round(Number(params.lengthBars))),
        );
      if (params.swing !== undefined)
        next.swing = Math.max(0, Math.min(0.5, Number(params.swing)));
      if (params.loop !== undefined) {
        if (typeof params.loop === "boolean") {
          next.loop = { ...(next.loop || {}), enabled: params.loop };
        } else if (typeof params.loop === "object" && params.loop !== null) {
          next.loop = { ...(next.loop || {}), ...params.loop };
        }
      }
      return {
        project: next,
        result: {
          bpm: next.bpm,
          signature: next.signature,
          lengthBars: next.lengthBars,
          swing: next.swing,
          loop: next.loop,
        },
      };
    }

    case "add_track": {
      if (next.tracks.length >= 64) {
        throw new Error("Cannot add track: maximum 64 tracks reached");
      }
      const kind =
        params.kind === "drums"
          ? "drums"
          : params.kind === "audio"
            ? "audio"
            : "synth";
      const requestedId = params.id || params.trackId;
      const id =
        requestedId && !next.tracks.some((t) => t.id === requestedId)
          ? String(requestedId)
          : `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const name =
        params.name ||
        (kind === "drums"
          ? "Drums"
          : kind === "audio"
            ? `Audio ${next.tracks.length + 1}`
            : `Synth ${next.tracks.length + 1}`);

      let initParams =
        kind === "synth"
          ? {
              waveform: "sawtooth",
              cutoff: 1000,
              resonance: 2,
              attack: 0.01,
              decay: 0.2,
              sustain: 0.5,
              release: 0.2,
            }
          : {};

      let ignoredParams = [];
      if (params.params && typeof params.params === "object") {
        const schema = INSTRUMENT_SCHEMAS[kind] || SYNTH_PARAM_SCHEMA;
        const res = validateAndFilterParams(schema, params.params);
        initParams = { ...initParams, ...res.filtered };
        ignoredParams = res.ignoredParams;
      }

      const newTrack = {
        id,
        name,
        kind,
        volume: 0.8,
        pan: 0,
        mute: false,
        solo: false,
        recordArm: false,
        midiInput: { deviceId: null, channel: "omni", enabled: true },
        midiOutput: { deviceId: null, channel: 1, enabled: false },
        params: initParams,
        notes: [],
        audioClips: kind === "audio" ? [] : undefined,
        automation: {},
        sends: [],
      };
      next.tracks.push(newTrack);
      return {
        project: next,
        result: { trackId: id, name, kind, ignoredParams },
      };
    }

    case "remove_track": {
      const trackId = params.trackId || params.id;
      const initialLen = next.tracks.length;
      next.tracks = next.tracks.filter((t) => t.id !== trackId);
      if (next.tracks.length === initialLen) {
        throw new Error(`Track not found: ${trackId}`);
      }
      return { project: next, result: { removed: trackId } };
    }

    case "move_track": {
      const trackId = params.trackId || params.id;
      const currentIndex = next.tracks.findIndex((t) => t.id === trackId);
      if (currentIndex === -1) {
        throw new Error(`Track not found: ${trackId}`);
      }
      let targetIndex = currentIndex;
      if (params.direction === "up") {
        targetIndex = Math.max(0, currentIndex - 1);
      } else if (params.direction === "down") {
        targetIndex = Math.min(next.tracks.length - 1, currentIndex + 1);
      } else if (params.targetIndex !== undefined) {
        targetIndex = Math.max(
          0,
          Math.min(
            next.tracks.length - 1,
            Math.round(Number(params.targetIndex)),
          ),
        );
      }
      if (targetIndex !== currentIndex) {
        const [track] = next.tracks.splice(currentIndex, 1);
        next.tracks.splice(targetIndex, 0, track);
      }
      return {
        project: next,
        result: { trackId, fromIndex: currentIndex, toIndex: targetIndex },
      };
    }

    case "reorder_tracks": {
      const trackIds = Array.isArray(params.trackIds) ? params.trackIds : [];
      if (trackIds.length > 0) {
        const trackMap = new Map(next.tracks.map((t) => [t.id, t]));
        const reordered = [];
        for (const id of trackIds) {
          const t = trackMap.get(id);
          if (t) {
            reordered.push(t);
            trackMap.delete(id);
          }
        }
        for (const t of trackMap.values()) {
          reordered.push(t);
        }
        next.tracks = reordered;
      }
      return {
        project: next,
        result: { trackIds: next.tracks.map((t) => t.id) },
      };
    }

    case "set_track": {
      const trackId = params.trackId || params.id;
      const track = next.tracks.find((t) => t.id === trackId);
      if (!track) throw new Error(`Track not found: ${trackId}`);

      if (params.name !== undefined) track.name = String(params.name);
      if (params.volume !== undefined)
        track.volume = Math.max(0, Math.min(1.5, Number(params.volume)));
      if (params.pan !== undefined)
        track.pan = Math.max(-1, Math.min(1, Number(params.pan)));
      if (params.mute !== undefined) track.mute = Boolean(params.mute);
      if (params.solo !== undefined) track.solo = Boolean(params.solo);
      if (params.instrument !== undefined)
        track.instrument = String(params.instrument);

      let ignoredParams = [];
      if (params.params && typeof params.params === "object") {
        const instKey = (
          track.instrument ||
          track.kind ||
          "synth"
        ).toLowerCase();
        const schema = INSTRUMENT_SCHEMAS[instKey] || SYNTH_PARAM_SCHEMA;
        const res = validateAndFilterParams(schema, params.params);
        track.params = { ...track.params, ...res.filtered };
        ignoredParams = res.ignoredParams;
      }
      return { project: next, result: { ok: true, track, ignoredParams } };
    }

    case "set_instrument": {
      const trackId = params.trackId || params.id;
      const track = next.tracks.find((t) => t.id === trackId);
      if (!track) throw new Error(`Track not found: ${trackId}`);
      const rawInst =
        params.instrument === null || params.instrument === ""
          ? "none"
          : params.instrument || "synth";
      const inst = String(rawInst).toLowerCase();
      track.instrument = inst;
      let ignoredParams = [];
      if (
        inst !== "none" &&
        params.params &&
        typeof params.params === "object"
      ) {
        const schema = INSTRUMENT_SCHEMAS[inst] || SYNTH_PARAM_SCHEMA;
        const res = validateAndFilterParams(schema, params.params);
        track.params = { ...track.params, ...res.filtered };
        ignoredParams = res.ignoredParams;
      }
      return {
        project: next,
        result: {
          ok: true,
          trackId,
          instrument: inst,
          track,
          ignoredParams,
        },
      };
    }

    case "add_notes":
    case "write_notes": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);

      const normalized = normalizeNotes(
        params.units || "ppqn",
        params.notes || [],
        next.signature || [4, 4],
      );
      const mode = params.mode || "replace";

      if (mode === "replace") {
        track.notes = normalized;
      } else {
        // merge
        track.notes = [...track.notes, ...normalized];
      }
      // sort notes by position
      track.notes.sort((a, b) => a.position - b.position);
      const maxEndPulse = track.notes.reduce(
        (max, n) => Math.max(max, (n.position || 0) + (n.duration || 0)),
        0,
      );
      ensureProjectCoversPulses(next, maxEndPulse);
      return {
        project: next,
        result: { trackId: track.id, count: track.notes.length },
      };
    }

    case "clear_notes": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);

      if (params.fromStep !== undefined || params.toStep !== undefined) {
        const fromPpqn = stepToPpqn(params.fromStep ?? 0);
        const toPpqn = stepToPpqn(params.toStep ?? 128);
        track.notes = track.notes.filter(
          (n) => n.position < fromPpqn || n.position >= toPpqn,
        );
      } else {
        track.notes = [];
      }
      return {
        project: next,
        result: { trackId: track.id, remaining: track.notes.length },
      };
    }

    case "set_master": {
      if (params.volume !== undefined) {
        next.master.volume = Math.max(0, Math.min(1.0, Number(params.volume)));
      }
      return {
        project: next,
        result: { ok: true, volume: next.master.volume },
      };
    }

    case "reset_param": {
      const scope = params.scope || "track";
      const param = params.param;
      if (!param) throw new Error("reset_param requires param name");
      if (scope === "master") {
        const def = MASTER_SCHEMA[param]?.default;
        if (def === undefined)
          throw new Error(`Unknown master param: ${param}`);
        next.master[param] = def;
        return {
          project: next,
          result: { ok: true, scope, param, value: def },
        };
      }
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      if (scope === "track") {
        const def = TRACK_MIX_SCHEMA[param]?.default;
        if (def === undefined)
          throw new Error(`Unknown track mix param: ${param}`);
        track[param] = def;
        return {
          project: next,
          result: { ok: true, trackId: track.id, param, value: def },
        };
      }
      if (scope === "synth") {
        const instKey = (
          track.instrument ||
          track.kind ||
          "synth"
        ).toLowerCase();
        const schema = INSTRUMENT_SCHEMAS[instKey] || SYNTH_PARAM_SCHEMA;
        const def =
          schema[param]?.default ?? SYNTH_PARAM_SCHEMA[param]?.default;
        if (def === undefined) throw new Error(`Unknown synth param: ${param}`);
        track.params = track.params || {};
        track.params[param] = def;
        return {
          project: next,
          result: { ok: true, trackId: track.id, param, value: def },
        };
      }
      throw new Error(`Unknown scope: ${scope}`);
    }

    case "reset_track": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const mode = params.mode || "mixer";
      if (mode === "mixer" || mode === "all") {
        track.volume = TRACK_MIX_SCHEMA.volume.default;
        track.pan = TRACK_MIX_SCHEMA.pan.default;
        track.mute = TRACK_MIX_SCHEMA.mute.default;
        track.solo = TRACK_MIX_SCHEMA.solo.default;
      }
      if (mode === "params" || mode === "all") {
        const instKey = track.instrument || track.kind;
        track.params = getDefaultParams(instKey);
      }
      return { project: next, result: { ok: true, trackId: track.id, mode } };
    }

    case "reset_project": {
      const template = params.template || "basic-beat";
      const created = createProject(template);
      if (params.name) created.name = String(params.name);
      if (params.bpm !== undefined && Number.isFinite(Number(params.bpm))) {
        created.bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, Number(params.bpm)));
      }
      return { project: created, result: { ok: true, name: created.name } };
    }

    case "apply_preset": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const presetName = params.preset;
      const presetData = INSTRUMENT_PRESETS[presetName];
      if (!presetData) throw new Error(`Unknown preset: ${presetName}`);
      const targetInstrument = String(
        presetData.instrument || "synth",
      ).toLowerCase();
      track.instrument = targetInstrument;
      const defaultParams = getDefaultParams(targetInstrument);
      track.params = { ...defaultParams, ...presetData };
      if (
        Array.isArray(presetData.defaultFx) &&
        (!Array.isArray(track.fx) || track.fx.length === 0)
      ) {
        track.fx = structuredClone(presetData.defaultFx).map((fx, idx) => ({
          id: fx.id || `fx_${presetName}_${idx}`,
          ...fx,
        }));
      }
      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          preset: presetName,
          instrument: targetInstrument,
        },
      };
    }

    case "list_schemas": {
      const category = String(params.category || "all").toLowerCase();
      const name = params.name ? String(params.name).toLowerCase() : null;
      const res = { ok: true };
      if (category === "all" || category === "instruments") {
        res.instruments = name
          ? { [name]: INSTRUMENT_SCHEMAS[name] || null }
          : INSTRUMENT_SCHEMAS;
      }
      if (category === "all" || category === "fx") {
        res.fx = name ? { [name]: FX_SCHEMAS[name] || null } : FX_SCHEMAS;
      }
      if (category === "all" || category === "presets") {
        res.presets = Object.keys(INSTRUMENT_PRESETS);
      }
      if (category === "all" || category === "transport") {
        res.transport = name
          ? { [name]: TRANSPORT_SCHEMA[name] || null }
          : TRANSPORT_SCHEMA;
      }
      return { project: next, result: res };
    }

    case "design_sound": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const recipeName = String(
        params.recipe || params.preset || "dj-airhorn",
      ).toLowerCase();
      const presetData =
        INSTRUMENT_PRESETS[recipeName] || INSTRUMENT_PRESETS["dj-airhorn"];
      const targetInstrument = String(
        params.instrument || presetData.instrument || "nano",
      ).toLowerCase();
      track.instrument = targetInstrument;
      const defaultParams = getDefaultParams(targetInstrument);
      const overrides =
        params.overrides && typeof params.overrides === "object"
          ? params.overrides
          : {};
      track.params = { ...defaultParams, ...presetData, ...overrides };

      if (Array.isArray(params.fx)) {
        track.fx = params.fx.map((fx, idx) => ({
          id: fx.id || `fx_${recipeName}_${idx}`,
          ...normalizeFxParams(fx.type, fx),
        }));
      } else if (Array.isArray(presetData.defaultFx)) {
        track.fx = structuredClone(presetData.defaultFx).map((fx, idx) => ({
          id: fx.id || `fx_${recipeName}_${idx}`,
          ...fx,
        }));
      }

      if (params.insertDefaultPattern) {
        if (recipeName === "dj-airhorn") {
          const rootPitch = Number(track.params.rootKey || 66);
          // Iconic dancehall / MLG DJ Airhorn: "wha - wha - wha - whaaaaaaaaaa↘"
          track.notes = [
            { position: 0, duration: 200, pitch: rootPitch, velocity: 0.92 },
            { position: 240, duration: 200, pitch: rootPitch, velocity: 0.95 },
            { position: 480, duration: 200, pitch: rootPitch, velocity: 0.98 },
            { position: 720, duration: 1920, pitch: rootPitch, velocity: 1.0 },
          ];
        } else if (recipeName === "reggae-siren") {
          track.notes = [
            { position: 0, duration: 1920, pitch: 69, velocity: 0.95 },
            { position: 1920, duration: 1920, pitch: 67, velocity: 0.9 },
          ];
        } else {
          track.notes = [
            { position: 0, duration: 480, pitch: 60, velocity: 0.9 },
            { position: 480, duration: 480, pitch: 64, velocity: 0.9 },
            { position: 960, duration: 960, pitch: 67, velocity: 0.95 },
          ];
        }
      }

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          recipe: recipeName,
          instrument: track.instrument,
          track,
        },
      };
    }

    case "reset": {
      const scope = params.scope || "project";
      if (scope === "param") {
        return applyCommand(next, "reset_param", params);
      }
      if (scope === "track") {
        return applyCommand(next, "reset_track", params);
      }
      if (scope === "pattern") {
        return applyCommand(next, "clear_notes", params);
      }
      if (scope === "project") {
        return applyCommand(next, "reset_project", params);
      }
      throw new Error(`Unknown reset scope: ${scope}`);
    }

    case "manage_fx": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);

      const fxType = params.fxType;
      const isMidi = [
        "arpeggio",
        "pitch",
        "velocity",
        "zeitgeist",
        "groove",
        "notefilter",
        "filter",
        "chord",
        "humanize",
      ].includes(fxType);
      const fxListKey = isMidi ? "midiFx" : "fx";
      track[fxListKey] = track[fxListKey] || [];

      const action = params.action || "add";
      const fxId =
        params.fxId ||
        `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      if (action === "add") {
        if (!fxType) throw new Error("manage_fx add requires fxType");
        const defaults = getDefaultParams(fxType);
        const normInput = normalizeFxParams(fxType, params.params || {});
        const newFx = {
          id: fxId,
          type: fxType,
          ...defaults,
          ...normInput,
        };
        track[fxListKey].push(newFx);
        return {
          project: next,
          result: { ok: true, action: "add", trackId: track.id, fx: newFx },
        };
      }

      const findFxItem = () =>
        params.fxId
          ? track[fxListKey].find((f) => f.id === params.fxId)
          : track[fxListKey].find((f) => f.type === fxType);

      if (action === "update") {
        const item = findFxItem();
        if (!item) {
          throw new Error(`FX not found: ${params.fxId || fxType}`);
        }
        const normInput = normalizeFxParams(
          item.type || fxType,
          params.params || {},
        );
        Object.assign(item, normInput);
        return {
          project: next,
          result: { ok: true, action: "update", trackId: track.id, fx: item },
        };
      }

      if (action === "reset") {
        const item = findFxItem();
        if (!item) {
          throw new Error(`FX not found: ${params.fxId || fxType}`);
        }
        const defaults = getDefaultParams(item.type);
        for (const [k, v] of Object.entries(defaults)) {
          item[k] = v;
        }
        return {
          project: next,
          result: { ok: true, action: "reset", trackId: track.id, fx: item },
        };
      }

      if (action === "remove") {
        const lenBefore = track[fxListKey].length;
        track[fxListKey] = track[fxListKey].filter((f) =>
          params.fxId ? f.id !== params.fxId : f.type !== fxType,
        );
        if (track[fxListKey].length === lenBefore) {
          throw new Error(`FX not found: ${params.fxId || fxType}`);
        }
        return {
          project: next,
          result: {
            ok: true,
            action: "remove",
            trackId: track.id,
            remaining: track[fxListKey].length,
          },
        };
      }

      throw new Error(`Unknown manage_fx action: ${action}`);
    }

    case "toggle_step": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const step = Number(params.step ?? 0);
      track.stepMemory = track.stepMemory || {};

      const targetPitch =
        params.pitch !== undefined ? parsePitch(params.pitch) : null;
      const existingIndex = track.notes.findIndex((n) => {
        const nStep = ppqnToStep(n.position);
        if (nStep !== step) return false;
        if (targetPitch !== null) return n.pitch === targetPitch;
        return true;
      });

      if (existingIndex !== -1) {
        const removedNote = track.notes[existingIndex];
        track.stepMemory[step] = {
          pitch: removedNote.pitch,
          duration: removedNote.duration,
          velocity: removedNote.velocity,
          ...(removedNote.locks
            ? { locks: structuredClone(removedNote.locks) }
            : {}),
        };
        track.notes.splice(existingIndex, 1);
        return {
          project: next,
          result: { ok: true, toggled: "off", step, trackId: track.id },
        };
      } else {
        const mem = track.stepMemory[step];
        const pitch =
          targetPitch !== null
            ? targetPitch
            : mem
              ? mem.pitch
              : track.defaultPitch || (track.kind === "drums" ? 36 : 60);
        const duration = mem
          ? mem.duration
          : (params.duration ?? PPQN.SemiQuaver);
        const velocity = mem ? mem.velocity : (params.velocity ?? 0.85);

        const newNote = {
          position: stepToPpqn(step),
          duration,
          pitch,
          velocity,
          ...(mem?.locks ? { locks: structuredClone(mem.locks) } : {}),
        };
        track.notes.push(newNote);
        track.notes.sort((a, b) => a.position - b.position);
        return {
          project: next,
          result: {
            ok: true,
            toggled: "on",
            step,
            trackId: track.id,
            note: newNote,
          },
        };
      }
    }

    case "set_step_velocity": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const step = Number(params.step ?? 0);
      const rawVel = Number(params.velocity ?? 0.85);
      const velocity =
        Math.round(Math.max(0.05, Math.min(1, rawVel)) * 100) / 100;

      let updated = 0;
      for (const note of track.notes) {
        if (ppqnToStep(note.position) === step) {
          note.velocity = velocity;
          updated++;
        }
      }
      if (track.stepMemory && track.stepMemory[step]) {
        track.stepMemory[step].velocity = velocity;
      }

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          step,
          velocity,
          updated,
        },
      };
    }

    case "set_step_lock": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const step = Math.max(0, Math.round(Number(params.step ?? 0)));
      const clearAll = Boolean(params.clear && !params.param);

      const lockPatch =
        params.locks && typeof params.locks === "object"
          ? { ...params.locks }
          : params.param
            ? { [params.param]: params.clear ? null : params.value }
            : {};

      let updated = 0;
      let lastLocks = {};
      for (const note of track.notes) {
        if (ppqnToStep(note.position) !== step) continue;
        if (clearAll) {
          delete note.locks;
        } else {
          const nextLocks = { ...(note.locks || {}) };
          for (const [k, v] of Object.entries(lockPatch)) {
            if (v === null || v === undefined) {
              delete nextLocks[k];
            } else {
              nextLocks[k] = v;
            }
          }
          if (Object.keys(nextLocks).length > 0) {
            note.locks = nextLocks;
          } else {
            delete note.locks;
          }
          lastLocks = note.locks ? { ...note.locks } : {};
        }
        updated++;
      }

      if (track.stepMemory && track.stepMemory[step]) {
        if (clearAll) {
          delete track.stepMemory[step].locks;
        } else {
          const memLocks = { ...(track.stepMemory[step].locks || {}) };
          for (const [k, v] of Object.entries(lockPatch)) {
            if (v === null || v === undefined) delete memLocks[k];
            else memLocks[k] = v;
          }
          track.stepMemory[step].locks = memLocks;
        }
      }

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          step,
          updated,
          locks: lastLocks,
        },
      };
    }

    case "set_automation": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const param = params.param;
      if (!param || typeof param !== "string") {
        throw new Error("set_automation requires a valid param name");
      }
      track.automation = track.automation || {};

      if (Array.isArray(params.points)) {
        track.automation[param] = [...params.points]
          .map((pt) => ({
            time: Number(pt.time || 0),
            value: Number(pt.value || 0),
          }))
          .sort((a, b) => a.time - b.time);
      } else if (params.time !== undefined && params.value !== undefined) {
        track.automation[param] = track.automation[param] || [];
        const t = Number(params.time);
        const v = Number(params.value);
        const existingIdx = track.automation[param].findIndex(
          (p) => Math.abs(p.time - t) < 0.0001,
        );
        if (existingIdx !== -1) {
          track.automation[param][existingIdx].value = v;
        } else {
          track.automation[param].push({ time: t, value: v });
          track.automation[param].sort((a, b) => a.time - b.time);
        }
      } else {
        throw new Error(
          "set_automation requires points array or time/value pair",
        );
      }

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          param,
          pointCount: track.automation[param].length,
        },
      };
    }

    case "clear_automation": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      if (params.param) {
        if (track.automation) {
          track.automation[params.param] = [];
        }
      } else {
        track.automation = {};
      }
      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          param: params.param || "all",
        },
      };
    }

    case "add_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];

      const rawClip = params.clip || params || {};
      const clipId =
        rawClip.id ||
        `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const bpm = next.bpm || 120;
      const duration = Math.max(0.0625, Number(rawClip.duration ?? 4));
      const clipDurSec = (duration * 60) / bpm;
      const clip = {
        id: clipId,
        name: rawClip.name || "Audio Clip",
        sample: rawClip.sample || "",
        time: Math.max(0, Number(rawClip.time ?? 0)),
        duration,
        offset: Math.max(0, Number(rawClip.offset ?? 0)),
        gain: Math.max(0, Math.min(2.0, Number(rawClip.gain ?? 1.0))),
      };
      if (rawClip.fadeIn !== undefined)
        clip.fadeIn = Math.max(
          0,
          Math.min(clipDurSec, Number(rawClip.fadeIn) || 0),
        );
      if (rawClip.fadeOut !== undefined)
        clip.fadeOut = Math.max(
          0,
          Math.min(clipDurSec, Number(rawClip.fadeOut) || 0),
        );
      if (rawClip.fadeInType !== undefined)
        clip.fadeInType = normalizeFadeType(rawClip.fadeInType);
      if (rawClip.fadeOutType !== undefined)
        clip.fadeOutType = normalizeFadeType(rawClip.fadeOutType);
      if (Array.isArray(rawClip.gainEnvelope))
        clip.gainEnvelope = normalizeGainEnvelope(
          rawClip.gainEnvelope,
          clipDurSec,
        );
      if (rawClip.muted !== undefined) clip.muted = Boolean(rawClip.muted);
      if (rawClip.color !== undefined) clip.color = String(rawClip.color);
      if (rawClip.groupId !== undefined) clip.groupId = rawClip.groupId;
      if (
        rawClip.pitch !== undefined &&
        Number.isFinite(Number(rawClip.pitch))
      ) {
        clip.pitch = Math.max(-24, Math.min(24, Number(rawClip.pitch)));
      }
      if (
        rawClip.speed !== undefined &&
        Number.isFinite(Number(rawClip.speed))
      ) {
        clip.speed = Math.max(0.25, Math.min(4.0, Number(rawClip.speed)));
      }
      if (rawClip.stretchToMatchTempo !== undefined) {
        clip.stretchToMatchTempo = Boolean(rawClip.stretchToMatchTempo);
      }
      if (
        rawClip.sourceBpm !== undefined &&
        Number.isFinite(Number(rawClip.sourceBpm))
      ) {
        clip.sourceBpm = Math.max(20, Math.min(300, Number(rawClip.sourceBpm)));
      }

      track.audioClips.push(clip);
      track.audioClips.sort((a, b) => a.time - b.time);
      ensureProjectCoversPulses(
        next,
        (clip.time + clip.duration) * PPQN.Quarter,
      );

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "set_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      if (params.patch && typeof params.patch === "object") {
        const bpm = next.bpm || 120;
        if (params.patch.name !== undefined)
          clip.name = String(params.patch.name);
        if (params.patch.sample !== undefined)
          clip.sample = String(params.patch.sample);
        if (params.patch.time !== undefined)
          clip.time = Math.max(0, Number(params.patch.time));
        if (params.patch.duration !== undefined)
          clip.duration = Math.max(0.0625, Number(params.patch.duration));
        if (params.patch.offset !== undefined)
          clip.offset = Math.max(0, Number(params.patch.offset));
        if (params.patch.gain !== undefined)
          clip.gain = Math.max(0, Math.min(2.0, Number(params.patch.gain)));

        const clipDurSec = ((clip.duration || 4) * 60) / bpm;
        if (params.patch.fadeIn !== undefined)
          clip.fadeIn = Math.max(
            0,
            Math.min(clipDurSec, Number(params.patch.fadeIn) || 0),
          );
        if (params.patch.fadeOut !== undefined)
          clip.fadeOut = Math.max(
            0,
            Math.min(clipDurSec, Number(params.patch.fadeOut) || 0),
          );
        if (params.patch.fadeInType !== undefined)
          clip.fadeInType = normalizeFadeType(params.patch.fadeInType);
        if (params.patch.fadeOutType !== undefined)
          clip.fadeOutType = normalizeFadeType(params.patch.fadeOutType);
        if (Array.isArray(params.patch.gainEnvelope))
          clip.gainEnvelope = normalizeGainEnvelope(
            params.patch.gainEnvelope,
            clipDurSec,
          );
        if (params.patch.muted !== undefined)
          clip.muted = Boolean(params.patch.muted);
        if (params.patch.color !== undefined)
          clip.color = String(params.patch.color);
        if (params.patch.groupId !== undefined)
          clip.groupId = params.patch.groupId;
        if (
          params.patch.pitch !== undefined &&
          Number.isFinite(Number(params.patch.pitch))
        ) {
          clip.pitch = Math.max(-24, Math.min(24, Number(params.patch.pitch)));
        }
        if (
          params.patch.speed !== undefined &&
          Number.isFinite(Number(params.patch.speed))
        ) {
          clip.speed = Math.max(
            0.25,
            Math.min(4.0, Number(params.patch.speed)),
          );
        }
        if (params.patch.stretchToMatchTempo !== undefined) {
          clip.stretchToMatchTempo = Boolean(params.patch.stretchToMatchTempo);
        }
        if (
          params.patch.sourceBpm !== undefined &&
          Number.isFinite(Number(params.patch.sourceBpm))
        ) {
          clip.sourceBpm = Math.max(
            20,
            Math.min(300, Number(params.patch.sourceBpm)),
          );
        }

        track.audioClips.sort((a, b) => a.time - b.time);
        ensureProjectCoversPulses(
          next,
          (clip.time + clip.duration) * PPQN.Quarter,
        );
      }

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "remove_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const initialLen = track.audioClips.length;
      track.audioClips = track.audioClips.filter((c) => c.id !== params.clipId);
      if (track.audioClips.length === initialLen) {
        throw new Error(`Audio clip not found: ${params.clipId}`);
      }
      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: params.clipId },
      };
    }

    case "split_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const idx = track.audioClips.findIndex((c) => c.id === params.clipId);
      if (idx === -1) throw new Error(`Audio clip not found: ${params.clipId}`);

      const clip = track.audioClips[idx];
      const clipStart = Number(clip.time || 0);
      const clipDur = Number(clip.duration || 4);
      const clipEnd = clipStart + clipDur;
      const splitBeat = Number(params.splitBeat);

      if (
        !Number.isFinite(splitBeat) ||
        splitBeat <= clipStart ||
        splitBeat >= clipEnd
      ) {
        throw new Error(
          `splitBeat (${params.splitBeat}) must lie strictly inside clip bounds (${clipStart}, ${clipEnd})`,
        );
      }

      const bpm = next.bpm || 120;
      const [leftClip, rightClip] = splitSingleAudioClip(clip, splitBeat, bpm);

      track.audioClips.splice(idx, 1, leftClip, rightClip);
      track.audioClips.sort((a, b) => a.time - b.time);

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          clips: [leftClip, rightClip],
        },
      };
    }

    case "trim_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      const oldStart = Number(clip.time || 0);
      const oldDur = Number(clip.duration || 4);
      const oldEnd = oldStart + oldDur;
      const newStart =
        params.startBeat !== undefined
          ? Math.max(0, Number(params.startBeat))
          : oldStart;
      const newEnd =
        params.endBeat !== undefined ? Number(params.endBeat) : oldEnd;

      if (
        !Number.isFinite(newStart) ||
        !Number.isFinite(newEnd) ||
        newEnd - newStart < 0.0625
      ) {
        throw new Error(
          `Invalid trim range [${newStart}, ${newEnd}] for clip ${clip.id}`,
        );
      }

      const bpm = next.bpm || 120;
      const secPerBeat = 60 / bpm;
      const deltaStartBeats = newStart - oldStart;
      const deltaStartSec = deltaStartBeats * secPerBeat;
      const newDuration = newEnd - newStart;
      const newDurSec = newDuration * secPerBeat;

      clip.time = newStart;
      clip.duration = newDuration;
      clip.offset = Math.max(0, Number(clip.offset || 0) + deltaStartSec);
      if (clip.fadeIn !== undefined) {
        clip.fadeIn = Math.max(0, Math.min(newDurSec, clip.fadeIn));
      }
      if (clip.fadeOut !== undefined) {
        clip.fadeOut = Math.max(0, Math.min(newDurSec, clip.fadeOut));
      }
      if (Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0) {
        const shifted = clip.gainEnvelope.map((pt) => ({
          time: Number((pt.time - deltaStartSec).toFixed(6)),
          value: pt.value,
        }));
        clip.gainEnvelope = normalizeGainEnvelope(
          shifted.filter((pt) => pt.time >= 0 && pt.time <= newDurSec),
          newDurSec,
        );
      }

      track.audioClips.sort((a, b) => a.time - b.time);
      ensureProjectCoversPulses(
        next,
        (clip.time + clip.duration) * PPQN.Quarter,
      );

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "duplicate_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      const clone = structuredClone(clip);
      clone.id = makeClipId();
      clone.time =
        params.time !== undefined
          ? Math.max(0, Number(params.time))
          : Number(clip.time || 0) + Number(clip.duration || 4);

      track.audioClips.push(clone);
      track.audioClips.sort((a, b) => a.time - b.time);
      ensureProjectCoversPulses(
        next,
        (clone.time + clone.duration) * PPQN.Quarter,
      );

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clone.id, clip: clone },
      };
    }

    case "join_audio_clips": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];

      const clipIds = Array.isArray(params.clipIds) ? params.clipIds : [];
      if (clipIds.length < 2) {
        throw new Error("join_audio_clips requires at least 2 clipIds");
      }

      const targets = clipIds.map((id) => {
        const found = track.audioClips.find((c) => c.id === id);
        if (!found) throw new Error(`Audio clip not found: ${id}`);
        return found;
      });
      targets.sort((a, b) => (a.time || 0) - (b.time || 0));

      const baseSample = targets[0].sample;
      for (const c of targets) {
        if (c.sample !== baseSample) {
          throw new Error(
            `Cannot join clips with different sample sources ('${baseSample}' vs '${c.sample}')`,
          );
        }
      }

      const first = targets[0];
      const last = targets[targets.length - 1];
      const minStart = Number(first.time || 0);
      const maxEnd = Math.max(
        ...targets.map((c) => Number(c.time || 0) + Number(c.duration || 4)),
      );
      const joinedDur = maxEnd - minStart;
      const bpm = next.bpm || 120;
      const secPerBeat = 60 / bpm;
      const joinedDurSec = joinedDur * secPerBeat;

      const mergedEnv = [];
      for (const c of targets) {
        if (Array.isArray(c.gainEnvelope) && c.gainEnvelope.length > 0) {
          const shiftSec = (Number(c.time || 0) - minStart) * secPerBeat;
          for (const pt of c.gainEnvelope) {
            mergedEnv.push({
              time: Number((pt.time + shiftSec).toFixed(6)),
              value: pt.value,
            });
          }
        }
      }

      const joinedClip = {
        ...structuredClone(first),
        time: minStart,
        duration: joinedDur,
        offset: Number(first.offset || 0),
        fadeIn: Number(first.fadeIn || 0),
        fadeOut: Number(last.fadeOut || 0),
        fadeOutType: last.fadeOutType || first.fadeOutType || "linear",
      };
      if (mergedEnv.length > 0) {
        joinedClip.gainEnvelope = normalizeGainEnvelope(
          mergedEnv,
          joinedDurSec,
        );
      } else {
        delete joinedClip.gainEnvelope;
      }

      const removeSet = new Set(clipIds);
      track.audioClips = track.audioClips.filter((c) => !removeSet.has(c.id));
      track.audioClips.push(joinedClip);
      track.audioClips.sort((a, b) => a.time - b.time);

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          clipId: joinedClip.id,
          clip: joinedClip,
        },
      };
    }

    case "crossfade_audio_clips": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];

      const clipA = track.audioClips.find((c) => c.id === params.clipIdA);
      const clipB = track.audioClips.find((c) => c.id === params.clipIdB);
      if (!clipA || !clipB) {
        throw new Error(
          `Crossfade requires valid clipIdA and clipIdB on track ${track.id}`,
        );
      }

      const first = (clipA.time || 0) <= (clipB.time || 0) ? clipA : clipB;
      const second = first === clipA ? clipB : clipA;
      const firstEnd = Number(first.time || 0) + Number(first.duration || 4);
      const existingOverlap = firstEnd - Number(second.time || 0);

      let overlapBeats =
        params.durationBeats !== undefined
          ? Math.max(0.0625, Number(params.durationBeats))
          : existingOverlap > 0.01
            ? existingOverlap
            : 1.0;

      const maxOverlap = Math.min(
        Number(first.duration || 4),
        Number(second.duration || 4),
      );
      overlapBeats = Math.min(overlapBeats, maxOverlap);

      if (Math.abs(existingOverlap - overlapBeats) > 1e-4) {
        second.time = Math.max(0, firstEnd - overlapBeats);
      }

      const bpm = next.bpm || 120;
      const fadeSec = Number(((overlapBeats * 60) / bpm).toFixed(6));
      const fadeType = normalizeFadeType(params.fadeType || "logarithmic");

      first.fadeOut = fadeSec;
      first.fadeOutType = fadeType;
      second.fadeIn = fadeSec;
      second.fadeInType = fadeType;

      track.audioClips.sort((a, b) => a.time - b.time);

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          overlapBeats,
          fadeSec,
          clips: [first, second],
        },
      };
    }

    case "set_clip_fades": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      const bpm = next.bpm || 120;
      const clipDurSec = ((clip.duration || 4) * 60) / bpm;

      if (params.fadeIn !== undefined) {
        clip.fadeIn = Math.max(
          0,
          Math.min(clipDurSec, Number(params.fadeIn) || 0),
        );
      }
      if (params.fadeOut !== undefined) {
        clip.fadeOut = Math.max(
          0,
          Math.min(clipDurSec, Number(params.fadeOut) || 0),
        );
      }
      if (params.fadeInType !== undefined) {
        clip.fadeInType = normalizeFadeType(params.fadeInType);
      }
      if (params.fadeOutType !== undefined) {
        clip.fadeOutType = normalizeFadeType(params.fadeOutType);
      }

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "set_clip_gain_envelope": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      const bpm = next.bpm || 120;
      const clipDurSec = ((clip.duration || 4) * 60) / bpm;
      let pts = Array.isArray(clip.gainEnvelope) ? [...clip.gainEnvelope] : [];

      if (Array.isArray(params.points)) {
        pts = params.points;
      } else if (params.removeTime !== undefined) {
        const targetTime = Number(params.removeTime);
        pts = pts.filter((pt) => Math.abs(pt.time - targetTime) > 1e-4);
      } else if (params.point && typeof params.point === "object") {
        const ptTime = Math.max(
          0,
          Math.min(clipDurSec, Number(params.point.time ?? 0)),
        );
        const ptVal = Math.max(0, Math.min(2, Number(params.point.value ?? 1)));
        pts = pts.filter((pt) => Math.abs(pt.time - ptTime) > 1e-4);
        pts.push({ time: ptTime, value: ptVal });
      }

      clip.gainEnvelope = normalizeGainEnvelope(pts, clipDurSec);

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "silence_audio_clip": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const clip = track.audioClips.find((c) => c.id === params.clipId);
      if (!clip) throw new Error(`Audio clip not found: ${params.clipId}`);

      clip.muted =
        params.muted !== undefined
          ? Boolean(params.muted)
          : !Boolean(clip.muted);

      return {
        project: next,
        result: { ok: true, trackId: track.id, clipId: clip.id, clip },
      };
    }

    case "silence_clip_range": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const idx = track.audioClips.findIndex((c) => c.id === params.clipId);
      if (idx === -1) throw new Error(`Audio clip not found: ${params.clipId}`);

      const clip = track.audioClips[idx];
      const clipStart = Number(clip.time || 0);
      const clipDur = Number(clip.duration || 4);
      const clipEnd = clipStart + clipDur;

      const reqStart = Number(params.startBeat);
      const reqEnd = Number(params.endBeat);
      if (
        !Number.isFinite(reqStart) ||
        !Number.isFinite(reqEnd) ||
        reqEnd <= reqStart
      ) {
        throw new Error(
          `Invalid silence range [${params.startBeat}, ${params.endBeat}]`,
        );
      }

      const cutStart = Math.max(clipStart, reqStart);
      const cutEnd = Math.min(clipEnd, reqEnd);
      if (cutEnd <= cutStart) {
        return {
          project: next,
          result: {
            ok: true,
            trackId: track.id,
            clips: [clip],
            unchanged: true,
          },
        };
      }

      const bpm = next.bpm || 120;
      const secPerBeat = 60 / bpm;
      const replacement = [];

      // Left remaining segment
      if (cutStart - clipStart >= 0.0625) {
        const leftClip = structuredClone(clip);
        leftClip.duration = cutStart - clipStart;
        const leftDurSec = leftClip.duration * secPerBeat;
        leftClip.fadeOut = 0;
        if (leftClip.fadeIn !== undefined) {
          leftClip.fadeIn = Math.min(leftClip.fadeIn, leftDurSec);
        }
        if (Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0) {
          const boundaryVal = evaluateGainPointsAt(
            clip.gainEnvelope,
            leftDurSec,
          );
          const leftEnv = clip.gainEnvelope
            .filter((pt) => pt.time < leftDurSec - 1e-6)
            .map((pt) => ({ ...pt }));
          leftEnv.push({
            time: Number(leftDurSec.toFixed(6)),
            value: boundaryVal,
          });
          leftClip.gainEnvelope = normalizeGainEnvelope(leftEnv, leftDurSec);
        }
        replacement.push(leftClip);
      }

      // Right remaining segment
      if (clipEnd - cutEnd >= 0.0625) {
        const rightClip = structuredClone(clip);
        if (replacement.length > 0) {
          rightClip.id = makeClipId();
        }
        const cutEndRelBeats = cutEnd - clipStart;
        const cutEndRelSec = cutEndRelBeats * secPerBeat;
        rightClip.time = cutEnd;
        rightClip.duration = clipEnd - cutEnd;
        rightClip.offset = Number(clip.offset || 0) + cutEndRelSec;
        const rightDurSec = rightClip.duration * secPerBeat;
        rightClip.fadeIn = 0;
        if (rightClip.fadeOut !== undefined) {
          rightClip.fadeOut = Math.min(rightClip.fadeOut, rightDurSec);
        }
        if (Array.isArray(clip.gainEnvelope) && clip.gainEnvelope.length > 0) {
          const boundaryVal = evaluateGainPointsAt(
            clip.gainEnvelope,
            cutEndRelSec,
          );
          const rightEnv = [
            { time: 0, value: boundaryVal },
            ...clip.gainEnvelope
              .filter((pt) => pt.time > cutEndRelSec + 1e-6)
              .map((pt) => ({
                time: Number((pt.time - cutEndRelSec).toFixed(6)),
                value: pt.value,
              })),
          ];
          rightClip.gainEnvelope = normalizeGainEnvelope(rightEnv, rightDurSec);
        }
        replacement.push(rightClip);
      }

      track.audioClips.splice(idx, 1, ...replacement);
      track.audioClips.sort((a, b) => a.time - b.time);

      return {
        project: next,
        result: { ok: true, trackId: track.id, clips: replacement },
      };
    }

    case "set_track_send": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      const target = next.tracks.find((t) => t.id === params.targetTrackId);
      if (!target)
        throw new Error(`Target track not found: ${params.targetTrackId}`);

      track.sends = track.sends || [];
      const level = Math.max(0, Math.min(1.0, Number(params.level ?? 0)));
      const existing = track.sends.find(
        (s) => s.targetTrackId === params.targetTrackId,
      );
      if (existing) {
        existing.level = level;
      } else {
        track.sends.push({ targetTrackId: params.targetTrackId, level });
      }

      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          targetTrackId: params.targetTrackId,
          level,
        },
      };
    }

    case "remove_track_send": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.sends = track.sends || [];
      track.sends = track.sends.filter(
        (s) => s.targetTrackId !== params.targetTrackId,
      );
      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          targetTrackId: params.targetTrackId,
        },
      };
    }

    case "set_track_record_arm": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.recordArm = Boolean(params.armed);
      return {
        project: next,
        result: { ok: true, trackId: track.id, armed: track.recordArm },
      };
    }

    case "set_metronome": {
      if (!next.metronome || typeof next.metronome !== "object") {
        next.metronome = { enabled: false, volume: 0.8 };
      }
      if (params.enabled !== undefined) {
        next.metronome.enabled = Boolean(params.enabled);
      }
      if (params.volume !== undefined) {
        next.metronome.volume = Math.max(
          0,
          Math.min(1.0, Number(params.volume)),
        );
      }
      return {
        project: next,
        result: { ok: true, metronome: next.metronome },
      };
    }

    case "analyze_mix": {
      const durSec = Math.max(
        0.2,
        Math.min(
          60.0,
          Number(params.durationSeconds || params.duration || 2.0),
        ),
      );
      const sampleRate = Number(params.sampleRate || 44100);
      const totalFrames = Math.round(durSec * sampleRate);
      const left = new Float32Array(totalFrames);
      const right = new Float32Array(totalFrames);

      const bpm = next.bpm || 120;
      const masterVol =
        typeof next.master?.volume === "number" ? next.master.volume : 0.8;

      const tracks = next.tracks || [];
      const hasSolo = tracks.some((t) => t.solo);

      for (const track of tracks) {
        if (track.mute) continue;
        if (hasSolo && !track.solo) continue;

        const trkVol =
          (typeof track.volume === "number" ? track.volume : 0.8) * masterVol;
        const pan =
          typeof track.pan === "number"
            ? Math.max(-1, Math.min(1, track.pan))
            : 0;
        const panAngle = (pan + 1) * (Math.PI / 4);
        const gainL = Math.cos(panAngle) * trkVol;
        const gainR = Math.sin(panAngle) * trkVol;

        const isDrums = track.kind === "drums";
        const notes = track.notes || [];
        const tp = track.params || {};
        const isAirhorn =
          tp.samplePreset === "dj-airhorn" ||
          tp.filterType === "horn" ||
          (track.name && /airhorn/i.test(track.name));

        const trkL = new Float32Array(totalFrames);
        const trkR = new Float32Array(totalFrames);

        for (let nIdx = 0; nIdx < notes.length; nIdx++) {
          const note = notes[nIdx];
          const noteStartSec = pulsesToSeconds(note.position, bpm);
          if (noteStartSec >= durSec) continue;

          // Monophonic choke if next note overlaps
          let maxNoteDurSec = pulsesToSeconds(
            note.duration || PPQN.SemiQuaver,
            bpm,
          );
          if (tp.monophonic && nIdx + 1 < notes.length) {
            const nextStartSec = pulsesToSeconds(notes[nIdx + 1].position, bpm);
            if (nextStartSec > noteStartSec) {
              maxNoteDurSec = Math.min(
                maxNoteDurSec,
                nextStartSec - noteStartSec,
              );
            }
          }

          const noteDurSec = Math.min(durSec - noteStartSec, maxNoteDurSec);
          const startFrame = Math.floor(noteStartSec * sampleRate);
          const noteFrames = Math.floor(noteDurSec * sampleRate);
          const vel =
            typeof note.velocity === "number"
              ? note.velocity > 1.0
                ? note.velocity / 127
                : note.velocity
              : 0.8;

          const pitch = typeof note.pitch === "number" ? note.pitch : 60;
          const freq = isDrums
            ? pitch === 36
              ? 55
              : pitch === 38
                ? 200
                : 8000
            : 440 * Math.pow(2, (pitch - 69) / 12);

          let phase = 0;
          for (let f = 0; f < noteFrames && startFrame + f < totalFrames; f++) {
            const t = f / sampleRate;
            if (isAirhorn) {
              const u = f / Math.max(1, noteFrames);
              let pitchSt = 0;
              if (t < 0.03) pitchSt -= 2.0 * (1 - t / 0.03);
              if (u > 0.65) pitchSt -= 3.5 * ((u - 0.65) / 0.35);
              const fInst = freq * Math.pow(2, pitchSt / 12);
              phase += (2 * Math.PI * fInst) / sampleRate;
              const s =
                (0.45 * Math.sin(phase * 2) +
                  0.5 * Math.sin(phase * 3) +
                  0.6 * Math.sin(phase * 4) +
                  0.55 * Math.sin(phase * 5) +
                  0.4 * Math.sin(phase * 6)) *
                0.35 *
                vel;
              trkL[startFrame + f] += s * gainL;
              trkR[startFrame + f] += s * gainR;
            } else {
              const env = Math.exp(-t * (isDrums ? 12 : 3));
              let s = Math.sin(2 * Math.PI * freq * t) * env * vel;
              if (isDrums && pitch === 38) {
                s = (s * 0.5 + (Math.random() * 2 - 1) * 0.5) * env * vel;
              }
              trkL[startFrame + f] += s * gainL;
              trkR[startFrame + f] += s * gainR;
            }
          }
        }

        const fxList =
          Array.isArray(track.fx) && track.fx.length > 0
            ? track.fx
            : Array.isArray(tp.defaultFx)
              ? tp.defaultFx
              : [];
        const { outLeft, outRight } = processTrackOfflineFx(
          trkL,
          trkR,
          fxList,
          bpm,
          sampleRate,
        );
        for (let i = 0; i < totalFrames; i++) {
          left[i] += outLeft[i];
          right[i] += outRight[i];
        }
      }

      if (next.master?.limiter?.enabled) {
        const ceilingLin = Math.pow(
          10,
          (next.master.limiter.ceilingDb ?? -0.3) / 20,
        );
        for (let i = 0; i < totalFrames; i++) {
          if (Math.abs(left[i]) > ceilingLin) {
            left[i] = Math.tanh(left[i] / ceilingLin) * ceilingLin;
          }
          if (Math.abs(right[i]) > ceilingLin) {
            right[i] = Math.tanh(right[i] / ceilingLin) * ceilingLin;
          }
        }
      }

      const analysis = analyzeAudioBuffer({ left, right, sampleRate });
      return {
        project: next,
        result: {
          ...analysis,
          project: next.name || "Untitled",
          durationSeconds: durSec,
        },
      };
    }

    case "set_track_midi_routing": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) {
        throw new Error(`Track not found: ${params.trackId}`);
      }
      if (params.midiInput && typeof params.midiInput === "object") {
        track.midiInput = {
          ...(track.midiInput || {
            deviceId: null,
            channel: "omni",
            enabled: true,
          }),
          ...params.midiInput,
        };
      }
      if (params.midiOutput && typeof params.midiOutput === "object") {
        track.midiOutput = {
          ...(track.midiOutput || {
            deviceId: null,
            channel: 1,
            enabled: false,
          }),
          ...params.midiOutput,
        };
      }
      return {
        project: next,
        result: {
          trackId: track.id,
          midiInput: track.midiInput,
          midiOutput: track.midiOutput,
        },
      };
    }

    case "set_midi_learn_mapping": {
      const { mapping, warnings } = upsertMidiLearnMapping(next, params);
      return {
        project: next,
        result: { mapping, warnings },
      };
    }

    case "remove_midi_learn_mapping": {
      if (!Array.isArray(next.midiMappings)) next.midiMappings = [];
      const before = next.midiMappings.length;
      next.midiMappings = next.midiMappings.filter((m) => m.id !== params.id);
      return {
        project: next,
        result: {
          removed: before - next.midiMappings.length,
          id: params.id,
        },
      };
    }

    case "clear_midi_learn_mappings": {
      if (!Array.isArray(next.midiMappings)) next.midiMappings = [];
      const before = next.midiMappings.length;
      next.midiMappings = next.midiMappings.filter((m) => {
        if (params.trackId && m.trackId !== params.trackId) return true;
        if (
          params.deviceId !== undefined &&
          params.deviceId !== null &&
          (m.deviceId || null) !== (params.deviceId || null)
        ) {
          return true;
        }
        return false;
      });
      return {
        project: next,
        result: { removed: before - next.midiMappings.length },
      };
    }

    case "apply_midi_controller_preset": {
      const presetId = String(params.preset || "smc-mixer");
      const preset = MIDI_CONTROLLER_PRESETS[presetId];
      if (!preset) {
        throw new Error(`Unknown MIDI controller preset: ${presetId}`);
      }
      if (!Array.isArray(next.midiMappings) || params.clearExisting !== false) {
        next.midiMappings = [];
      }
      const bankOffset = Math.max(
        0,
        Math.floor(Number(params.bankOffset || 0)),
      );
      const channel = params.channel ?? preset.channel ?? "omni";
      const deviceId = params.deviceId ?? null;
      const tracks = (next.tracks || []).slice(
        bankOffset,
        bankOffset + (preset.strips || 7),
      );
      const created = [];

      tracks.forEach((track, idx) => {
        for (const spec of preset.trackMappings || []) {
          const { mapping } = upsertMidiLearnMapping(next, {
            cc: spec.offset + idx,
            deviceId,
            channel,
            trackId: track.id,
            param: spec.param,
            min: spec.min,
            max: spec.max,
            scaling: spec.scaling,
            mode: spec.mode,
          });
          created.push(mapping);
        }
      });

      for (const globalSpec of preset.globalMappings || []) {
        const { mapping } = upsertMidiLearnMapping(next, {
          cc: globalSpec.cc,
          deviceId,
          channel,
          trackId: globalSpec.trackId,
          param: globalSpec.param,
          min: globalSpec.min,
          max: globalSpec.max,
          scaling: globalSpec.scaling,
          mode: globalSpec.mode,
        });
        created.push(mapping);
      }

      return {
        project: next,
        result: {
          preset: presetId,
          addedCount: created.length,
          mappings: next.midiMappings,
        },
      };
    }

    case "import_midi_learn_mappings": {
      let raw = params.mappings;
      if (typeof raw === "string") {
        raw = JSON.parse(raw);
      }
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.midiMappings)
          ? raw.midiMappings
          : [];
      if (!Array.isArray(next.midiMappings) || params.clearExisting !== false) {
        next.midiMappings = [];
      }
      const imported = [];
      const warningSet = new Set();
      for (const entry of list) {
        if (!entry || typeof entry !== "object") continue;
        let trackId = entry.trackId;
        if (
          entry.trackIndex !== undefined &&
          trackId !== "master" &&
          trackId !== "transport" &&
          trackId !== "selected" &&
          !next.tracks.some((t) => t.id === trackId) &&
          next.tracks[entry.trackIndex]
        ) {
          trackId = next.tracks[entry.trackIndex].id;
        }
        const { mapping, warnings } = upsertMidiLearnMapping(next, {
          ...entry,
          trackId,
        });
        imported.push(mapping);
        for (const w of warnings) warningSet.add(w);
      }
      return {
        project: next,
        result: {
          importedCount: imported.length,
          mappings: next.midiMappings,
          warnings: [...warningSet],
        },
      };
    }

    case "commit_captured_midi": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) {
        throw new Error(`Track not found: ${params.trackId}`);
      }
      if (!Array.isArray(track.notes)) track.notes = [];
      const incoming = Array.isArray(params.notes) ? params.notes : [];
      const added = [];
      for (const n of incoming) {
        const note = {
          position: Math.max(0, Math.round(Number(n.position ?? 0))),
          duration: Math.max(1, Math.round(Number(n.duration ?? 240))),
          pitch: Math.max(0, Math.min(127, Math.round(Number(n.pitch ?? 60)))),
          velocity: Math.max(0, Math.min(1, Number(n.velocity ?? 0.8))),
        };
        const dupIdx = track.notes.findIndex(
          (existing) =>
            existing.pitch === note.pitch &&
            Math.abs(existing.position - note.position) < 30,
        );
        if (dupIdx >= 0) {
          track.notes[dupIdx] = note;
        } else {
          track.notes.push(note);
        }
        added.push(note);
      }
      return {
        project: next,
        result: {
          trackId: track.id,
          addedCount: added.length,
          notes: added,
        },
      };
    }

    case "add_label": {
      if (!Array.isArray(next.labels)) next.labels = [];
      const label = normalizeLabel(params);
      next.labels.push(label);
      next.labels.sort((a, b) => a.startBeat - b.startBeat);
      ensureProjectCoversPulses(next, label.endBeat * PPQN.Quarter);
      return {
        project: next,
        result: { ok: true, label, labels: next.labels },
      };
    }

    case "update_label": {
      if (!Array.isArray(next.labels)) next.labels = [];
      const idx = next.labels.findIndex((l) => l.id === params.labelId);
      if (idx === -1) {
        throw new Error(`Label not found: ${params.labelId}`);
      }
      const updated = normalizeLabel(params, next.labels[idx]);
      next.labels[idx] = updated;
      next.labels.sort((a, b) => a.startBeat - b.startBeat);
      ensureProjectCoversPulses(next, updated.endBeat * PPQN.Quarter);
      return {
        project: next,
        result: { ok: true, label: updated, labels: next.labels },
      };
    }

    case "remove_label": {
      if (!Array.isArray(next.labels)) next.labels = [];
      const before = next.labels.length;
      next.labels = next.labels.filter((l) => l.id !== params.labelId);
      if (next.labels.length === before) {
        throw new Error(`Label not found: ${params.labelId}`);
      }
      return {
        project: next,
        result: { ok: true, labelId: params.labelId, labels: next.labels },
      };
    }

    case "clear_labels": {
      const removedCount = Array.isArray(next.labels) ? next.labels.length : 0;
      next.labels = [];
      return {
        project: next,
        result: { ok: true, removedCount, labels: [] },
      };
    }

    case "list_labels": {
      const labels = Array.isArray(next.labels) ? next.labels : [];
      return {
        project: next,
        result: { ok: true, count: labels.length, labels },
      };
    }

    case "split_at_labels": {
      const labels = Array.isArray(next.labels) ? next.labels : [];
      const beatSet = new Set();
      for (const l of labels) {
        if (Number.isFinite(Number(l.startBeat))) {
          beatSet.add(Number(Number(l.startBeat).toFixed(6)));
        }
        if (
          params.includeRegionEnds &&
          Number.isFinite(Number(l.endBeat)) &&
          Number(l.endBeat) > Number(l.startBeat)
        ) {
          beatSet.add(Number(Number(l.endBeat).toFixed(6)));
        }
      }
      const splitBeats = [...beatSet].sort((a, b) => a - b);
      const bpm = next.bpm || 120;
      const targetTracks = params.trackId
        ? next.tracks.filter((t) => t.id === params.trackId)
        : next.tracks.filter((t) => t.kind === "audio");
      if (params.trackId && targetTracks.length === 0) {
        throw new Error(`Track not found: ${params.trackId}`);
      }

      let splitCount = 0;
      for (const trk of targetTracks) {
        if (!Array.isArray(trk.audioClips) || trk.audioClips.length === 0) {
          continue;
        }
        let working = trk.audioClips.slice();
        for (const beat of splitBeats) {
          const nextWorking = [];
          for (const clip of working) {
            const cStart = Number(clip.time || 0);
            const cEnd = cStart + Number(clip.duration || 4);
            if (beat >= cStart + 0.0625 && beat <= cEnd - 0.0625) {
              const [leftClip, rightClip] = splitSingleAudioClip(
                clip,
                beat,
                bpm,
              );
              nextWorking.push(leftClip, rightClip);
              splitCount++;
            } else {
              nextWorking.push(clip);
            }
          }
          working = nextWorking;
        }
        working.sort((a, b) => a.time - b.time);
        trk.audioClips = working;
      }

      return {
        project: next,
        result: { ok: true, splitCount, splitBeats },
      };
    }

    case "replace_audio_clip_segments": {
      const track = next.tracks.find((t) => t.id === params.trackId);
      if (!track) throw new Error(`Track not found: ${params.trackId}`);
      track.audioClips = track.audioClips || [];
      const idx = track.audioClips.findIndex((c) => c.id === params.clipId);
      if (idx === -1) throw new Error(`Audio clip not found: ${params.clipId}`);
      const segments = Array.isArray(params.segments) ? params.segments : [];
      if (segments.length === 0) {
        throw new Error(
          "replace_audio_clip_segments requires at least 1 segment",
        );
      }
      track.audioClips.splice(idx, 1, ...segments);
      track.audioClips.sort((a, b) => a.time - b.time);
      return {
        project: next,
        result: {
          ok: true,
          trackId: track.id,
          segments,
        },
      };
    }

    default:
      throw new Error(`Unknown command: ${name}`);
  }
}
