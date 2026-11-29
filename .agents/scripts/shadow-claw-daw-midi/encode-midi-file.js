/** @import { DawProject, DawProjectInput, DawTrack, DawNote, TempoMapEntry, TimeSignature } from "../types.js" */
import { CONTROL_TYPE } from "./control-type.js";
import { META_TYPE } from "./meta-type.js";
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { SMF_FORMAT_MULTI_TRACK } from "./smf-format-multi-track.js";
import { SMF_MAGIC_MTHD } from "./smf-magic-mthd.js";
import { SMF_MAGIC_MTRK } from "./smf-magic-mtrk.js";
import { resolveTrackNotes } from "../shadow-claw-daw/resolve-track-notes.js";
import { writeVarLen } from "./write-var-len.js";

/**
 * @typedef {object} EncodeMidiFileOptions
 * @property {number} [format=1] - 0 (single track) or 1 (multi-track)
 * @property {number} [division=960] - Ticks per quarter note
 * @property {boolean | number} [loops=true] - Whether to extend loops (or loop count)
 * @property {boolean} [bakeMidiFx=true] - Whether to bake arpeggiator/pitch/vel FX
 * @property {boolean} [bakeSwing=true] - Whether to bake 16th-note swing
 */

/**
 * @typedef {DawTrack & { type?: string }} EncodeMidiTrackLike
 */

/**
 * @typedef {(DawProject | DawProjectInput) & {
 *   title?: string,
 *   tracks?: EncodeMidiTrackLike[],
 *   signatureMap?: Array<{ pulse?: number, bar?: number, signature: TimeSignature }>,
 *   tempoMap?: TempoMapEntry[],
 * }} EncodeMidiProjectLike
 */

/**
 * Encodes text to UTF-8 bytes.
 *
 * @param {string} str
 * @returns {Uint8Array}
 */
function encodeText(str) {
  return new TextEncoder().encode(str || "");
}

/**
 * Encodes a ShadowClaw project into a Standard MIDI File (SMF).
 *
 * @param {EncodeMidiProjectLike} project - ShadowClaw project object
 * @param {EncodeMidiFileOptions} [options={}] - SMF encoding options
 * @returns {Uint8Array} Encoded Standard MIDI File bytes
 */
export function encodeMidiFile(project, options = {}) {
  const format =
    options.format !== undefined ? options.format : SMF_FORMAT_MULTI_TRACK;
  const division = options.division || PPQN.Quarter || 960;
  const bpm = Number(project.bpm) || 120;
  const title = project.name || project.title || "Untitled";
  /** @type {EncodeMidiTrackLike[]} */
  const tracks = project.tracks || [];

  // Helper to append a delta-time and raw bytes to a track byte array
  class TrackWriter {
    constructor() {
      /** @type {number[]} */
      this.bytes = [];
      /** @type {number} */
      this.currentTick = 0;
    }

    /**
     * @param {number} tick
     * @param {number[] | Uint8Array} eventBytes
     * @returns {void}
     */
    addEvent(tick, eventBytes) {
      const delta = Math.max(0, Math.floor(tick - this.currentTick));
      const vlq = writeVarLen(delta);
      for (let i = 0; i < vlq.length; i++) this.bytes.push(vlq[i]);
      for (let i = 0; i < eventBytes.length; i++)
        this.bytes.push(eventBytes[i]);
      this.currentTick = tick;
    }

    /**
     * @param {number} tick
     * @param {number} metaType
     * @param {number[] | Uint8Array} [dataBytes=[]]
     * @returns {void}
     */
    addMeta(tick, metaType, dataBytes = []) {
      const payload = Array.isArray(dataBytes)
        ? dataBytes
        : Array.from(dataBytes);
      const lenVlq = writeVarLen(payload.length);
      const eventBytes = [0xff, metaType, ...lenVlq, ...payload];
      this.addEvent(tick, eventBytes);
    }

    /**
     * @param {number} tick
     * @returns {void}
     */
    endTrack(tick) {
      this.addMeta(tick, META_TYPE.END_OF_TRACK, []);
    }

    /**
     * @returns {Uint8Array}
     */
    toArray() {
      return new Uint8Array(this.bytes);
    }
  }

  // Calculate microseconds per quarter note for tempo
  const usPerQuarter = Math.round(60_000_000 / bpm);
  const tempoBytes = [
    (usPerQuarter >>> 16) & 0xff,
    (usPerQuarter >>> 8) & 0xff,
    usPerQuarter & 0xff,
  ];

  // Time signature: default 4/4 (4, 2, 24, 8) -> 4 / 2^2
  const sigNum = Array.isArray(project.signature) ? project.signature[0] : 4;
  const sigDen = Array.isArray(project.signature) ? project.signature[1] : 4;
  const sigDenExp = Math.round(Math.log2(sigDen)) || 2;
  const timeSigBytes = [sigNum, sigDenExp, 24, 8];

  /** @type {Uint8Array[]} */
  const trackBuffers = [];

  if (format === SMF_FORMAT_MULTI_TRACK) {
    // TRACK 0: Conductor Track
    const conductor = new TrackWriter();
    conductor.addMeta(0, META_TYPE.TRACK_NAME, encodeText(title));

    /** @type {Array<{ pulse: number, order: number, metaType: number, bytes: number[] }>} */
    const conductorEvents = [];
    const sigEntries =
      Array.isArray(project.signatureMap) && project.signatureMap.length > 0
        ? project.signatureMap
        : [{ pulse: 0, signature: [sigNum, sigDen] }];
    for (const sEntry of sigEntries) {
      const s = Array.isArray(sEntry.signature)
        ? sEntry.signature
        : [sigNum, sigDen];
      const num = s[0] || 4;
      const den = s[1] || 4;
      const denExp = Math.round(Math.log2(den)) || 2;
      conductorEvents.push({
        pulse: Math.max(0, Math.round(Number(sEntry.pulse) || 0)),
        order: 0,
        metaType: META_TYPE.TIME_SIGNATURE,
        bytes: [num, denExp, 24, 8],
      });
    }

    const tempoEntries =
      Array.isArray(project.tempoMap) && project.tempoMap.length > 0
        ? project.tempoMap
        : [{ pulse: 0, bpm }];
    for (const tEntry of tempoEntries) {
      const tBpm = Number(tEntry.bpm) || bpm;
      const us = Math.max(1, Math.round(60_000_000 / tBpm));
      conductorEvents.push({
        pulse: Math.max(0, Math.round(Number(tEntry.pulse) || 0)),
        order: 1,
        metaType: META_TYPE.SET_TEMPO,
        bytes: [(us >>> 16) & 0xff, (us >>> 8) & 0xff, us & 0xff],
      });
    }

    conductorEvents.sort((a, b) => a.pulse - b.pulse || a.order - b.order);
    let lastConductorTick = 0;
    for (const ev of conductorEvents) {
      const delta = Math.max(0, ev.pulse - lastConductorTick);
      lastConductorTick = ev.pulse;
      conductor.addMeta(delta, ev.metaType, ev.bytes);
    }

    conductor.endTrack(0);
    trackBuffers.push(conductor.toArray());

    // TRACKS 1..N: Instrument Tracks
    let melChannelIndex = 0;
    tracks.forEach((track, index) => {
      const isDrums =
        track.kind === "drums" ||
        track.type === "drums" ||
        track.id === "drums" ||
        /drum/i.test(track.id) ||
        /drum/i.test(track.name);
      // MIDI Channel 10 is 0-indexed as channel 9
      /** @type {number} */
      let channel;
      if (isDrums) {
        channel = 9;
      } else {
        if (melChannelIndex === 9) melChannelIndex++; // skip drum channel
        channel = melChannelIndex % 16;
        melChannelIndex++;
      }

      // Collect notes using shared resolver
      /** @type {DawNote[]} */
      const resolvedNotes = resolveTrackNotes(
        /** @type {DawProject} */ (/** @type {unknown} */ (project)),
        /** @type {DawTrack} */ (/** @type {unknown} */ (track)),
        {
          loops: /** @type {any} */ (options.loops !== false),
          bakeMidiFx: options.bakeMidiFx !== false,
          bakeSwing: options.bakeSwing !== false,
        },
      );

      // Build note events
      /** @type {Array<{ tick: number, type: number, pitch: number, velocity: number }>} */
      const events = [];
      for (const note of resolvedNotes) {
        const startTick = Math.max(0, Math.floor(note.position));
        const endTick = Math.max(
          startTick + 1,
          Math.floor(note.position + note.duration),
        );
        const pitch = Math.min(127, Math.max(0, Math.floor(note.pitch)));
        let rawVel = note.velocity ?? 0.8;
        if (typeof rawVel === "number" && rawVel <= 1.0) {
          rawVel = Math.round(rawVel * 127);
        }
        const vel = Math.min(127, Math.max(1, Math.floor(rawVel)));

        // Note On: type 1
        // Note Off: type 0 (Note Off must come first if ticks match)
        events.push({ tick: startTick, type: 1, pitch, velocity: vel });
        events.push({ tick: endTick, type: 0, pitch, velocity: 0 });
      }

      // Sort events by tick ascending, with NOTE_OFF before NOTE_ON for same tick
      events.sort((a, b) => {
        if (a.tick !== b.tick) return a.tick - b.tick;
        return a.type - b.type; // 0 (OFF) before 1 (ON)
      });

      const trackWriter = new TrackWriter();
      trackWriter.addMeta(
        0,
        META_TYPE.TRACK_NAME,
        encodeText(track.name || `Track ${index + 1}`),
      );

      if (!isDrums && track.params?.program !== undefined) {
        trackWriter.addEvent(0, [
          CONTROL_TYPE.PROGRAM_CHANGE | channel,
          Number(track.params.program) & 0x7f,
        ]);
      }

      let lastTick = 0;
      for (const ev of events) {
        if (ev.type === 1) {
          // Note On
          trackWriter.addEvent(ev.tick, [
            CONTROL_TYPE.NOTE_ON | channel,
            ev.pitch,
            ev.velocity,
          ]);
        } else {
          // Note Off
          trackWriter.addEvent(ev.tick, [
            CONTROL_TYPE.NOTE_OFF | channel,
            ev.pitch,
            0,
          ]);
        }
        lastTick = Math.max(lastTick, ev.tick);
      }

      trackWriter.endTrack(lastTick);
      trackBuffers.push(trackWriter.toArray());
    });
  } else {
    // FORMAT 0: Single Track merged
    const singleWriter = new TrackWriter();
    singleWriter.addMeta(0, META_TYPE.TRACK_NAME, encodeText(title));
    singleWriter.addMeta(0, META_TYPE.TIME_SIGNATURE, timeSigBytes);
    singleWriter.addMeta(0, META_TYPE.SET_TEMPO, tempoBytes);

    let melChannelIndex = 0;
    /** @type {Array<{ tick: number, type: number, channel: number, pitch: number, velocity: number }>} */
    const allEvents = [];

    tracks.forEach((track) => {
      const isDrums = track.type === "drums" || track.id === "drums";
      /** @type {number} */
      let channel;
      if (isDrums) {
        channel = 9;
      } else {
        if (melChannelIndex === 9) melChannelIndex++;
        channel = melChannelIndex % 16;
        melChannelIndex++;
      }

      /** @type {DawNote[]} */
      const resolvedNotes = resolveTrackNotes(
        /** @type {DawProject} */ (/** @type {unknown} */ (project)),
        /** @type {DawTrack} */ (/** @type {unknown} */ (track)),
        {
          loops: /** @type {any} */ (options.loops !== false),
          bakeMidiFx: options.bakeMidiFx !== false,
          bakeSwing: options.bakeSwing !== false,
        },
      );

      for (const note of resolvedNotes) {
        const startTick = Math.max(0, Math.floor(note.position));
        const endTick = Math.max(
          startTick + 1,
          Math.floor(note.position + note.duration),
        );
        const pitch = Math.min(127, Math.max(0, Math.floor(note.pitch)));
        let rawVel = note.velocity ?? 0.8;
        if (typeof rawVel === "number" && rawVel <= 1.0) {
          rawVel = Math.round(rawVel * 127);
        }
        const vel = Math.min(127, Math.max(1, Math.floor(rawVel)));

        allEvents.push({
          tick: startTick,
          type: 1,
          channel,
          pitch,
          velocity: vel,
        });
        allEvents.push({ tick: endTick, type: 0, channel, pitch, velocity: 0 });
      }
    });

    allEvents.sort((a, b) => {
      if (a.tick !== b.tick) return a.tick - b.tick;
      return a.type - b.type;
    });

    let lastTick = 0;
    for (const ev of allEvents) {
      if (ev.type === 1) {
        singleWriter.addEvent(ev.tick, [
          CONTROL_TYPE.NOTE_ON | ev.channel,
          ev.pitch,
          ev.velocity,
        ]);
      } else {
        singleWriter.addEvent(ev.tick, [
          CONTROL_TYPE.NOTE_OFF | ev.channel,
          ev.pitch,
          0,
        ]);
      }
      lastTick = Math.max(lastTick, ev.tick);
    }

    singleWriter.endTrack(lastTick);
    trackBuffers.push(singleWriter.toArray());
  }

  // Calculate total SMF file size
  // Header: 14 bytes (4 MThd + 4 len=6 + 2 format + 2 numTracks + 2 division)
  let totalSize = 14;
  for (const tb of trackBuffers) {
    totalSize += 8 + tb.length; // 4 MTrk + 4 len + data
  }

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  // MThd Header
  view.setUint32(0, SMF_MAGIC_MTHD, false);
  view.setUint32(4, 6, false);
  view.setUint16(8, format, false);
  view.setUint16(10, trackBuffers.length, false);
  view.setUint16(12, division, false);

  let offset = 14;
  for (const tb of trackBuffers) {
    view.setUint32(offset, SMF_MAGIC_MTRK, false);
    view.setUint32(offset + 4, tb.length, false);
    out.set(tb, offset + 8);
    offset += 8 + tb.length;
  }

  return out;
}
