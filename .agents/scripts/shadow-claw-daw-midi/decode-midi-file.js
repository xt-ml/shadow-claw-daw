/** @import { TempoMapEntry, TimeSignature } from "../types.js" */
import { CONTROL_TYPE } from "./control-type.js";
import { META_TYPE } from "./meta-type.js";
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { SMF_MAGIC_MTHD } from "./smf-magic-mthd.js";
import { SMF_MAGIC_MTRK } from "./smf-magic-mtrk.js";
import { readVarLen } from "./read-var-len.js";

/**
 * @typedef {object} DecodedSmfSignatureEntry
 * @property {number} pulse
 * @property {TimeSignature} signature
 */

/**
 * @typedef {object} DecodedSmfNote
 * @property {number} channel
 * @property {number} pitch
 * @property {number} position
 * @property {number} duration
 * @property {number} velocity
 */

/**
 * @typedef {object} DecodedSmfTrack
 * @property {string} name
 * @property {number | null} channel
 * @property {number | null} program
 * @property {TimeSignature | null} timeSignature
 * @property {DecodedSmfNote[]} notes
 */

/**
 * @typedef {object} DecodedSmfFile
 * @property {number} format
 * @property {number} division
 * @property {number} bpm
 * @property {TimeSignature} timeSignature
 * @property {TempoMapEntry[]} tempoMap
 * @property {DecodedSmfSignatureEntry[]} signatureMap
 * @property {DecodedSmfTrack[]} tracks
 */

/**
 * Decodes UTF-8 bytes to text.
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function decodeText(bytes) {
  return new TextDecoder().decode(bytes);
}

/**
 * Decodes a Standard MIDI File (SMF) buffer into a structured MIDI object.
 *
 * @param {ArrayBuffer | Uint8Array} input - Raw SMF binary data
 * @returns {DecodedSmfFile} Parsed MIDI structure
 */
export function decodeMidiFile(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (bytes.length < 14) {
    throw new Error("Invalid MIDI file: buffer too short");
  }

  const headerMagic = view.getUint32(0, false);
  if (headerMagic !== SMF_MAGIC_MTHD) {
    throw new Error(
      `Invalid MIDI file: expected 'MThd' (0x4D546864), got 0x${headerMagic.toString(16)}`,
    );
  }

  const headerLength = view.getUint32(4, false);
  if (headerLength < 6) {
    throw new Error(`Invalid MIDI header length: ${headerLength}`);
  }

  const format = view.getUint16(8, false);
  const numTracks = view.getUint16(10, false);
  const division = view.getUint16(12, false);

  if (division & 0x8000) {
    throw new Error("SMPTE time division not currently supported");
  }

  let offset = 8 + headerLength;
  /** @type {DecodedSmfTrack[]} */
  const tracks = [];
  /** @type {number | null} */
  let detectedBpm = null;
  /** @type {TimeSignature | null} */
  let detectedTimeSig = null;
  /** @type {TempoMapEntry[]} */
  const tempoMap = [];
  /** @type {DecodedSmfSignatureEntry[]} */
  const signatureMap = [];

  for (let t = 0; t < numTracks && offset < bytes.length; t++) {
    if (offset + 8 > bytes.length) break;

    const chunkMagic = view.getUint32(offset, false);
    const chunkLength = view.getUint32(offset + 4, false);
    offset += 8;

    if (chunkMagic !== SMF_MAGIC_MTRK) {
      // Skip unknown chunk
      offset += chunkLength;
      continue;
    }

    const chunkEnd = offset + chunkLength;
    let currentTick = 0;
    let runningStatus = 0;
    let trackName = "";
    /** @type {number | null} */
    let trackChannel = null;
    /** @type {number | null} */
    let trackProgram = null;
    /** @type {TimeSignature | null} */
    let timeSignature = null;

    // Active notes map: key `${channel}:${pitch}` -> { position, velocity }
    /** @type {Map<string, { position: number, velocity: number }>} */
    const activeNotes = new Map();
    /** @type {DecodedSmfNote[]} */
    const notes = [];

    while (offset < chunkEnd && offset < bytes.length) {
      // 1. Read delta time
      const { value: delta, bytesRead } = readVarLen(bytes, offset);
      offset += bytesRead;
      currentTick += delta;

      if (offset >= chunkEnd) break;

      // 2. Read event status
      let status = bytes[offset];
      if (status >= 0x80) {
        runningStatus = status;
        offset++;
      } else {
        // Running status mode: status byte is implied
        if (runningStatus === 0) {
          throw new Error(
            `MIDI running status error at tick ${currentTick}, offset ${offset}`,
          );
        }
        status = runningStatus;
      }

      // 3. Process event
      if (status === 0xff) {
        // Meta event
        const metaType = bytes[offset++];
        const { value: metaLen, bytesRead: metaLenBytes } = readVarLen(
          bytes,
          offset,
        );
        offset += metaLenBytes;

        const metaData = bytes.subarray(offset, offset + metaLen);
        offset += metaLen;

        if (metaType === META_TYPE.SET_TEMPO && metaLen === 3) {
          const usPerBeat =
            (metaData[0] << 16) | (metaData[1] << 8) | metaData[2];
          if (usPerBeat > 0) {
            const evBpm = Math.round(60_000_000 / usPerBeat);
            if (detectedBpm === null) detectedBpm = evBpm;
            tempoMap.push({ pulse: currentTick, bpm: evBpm });
          }
        } else if (metaType === META_TYPE.TIME_SIGNATURE && metaLen >= 2) {
          timeSignature = [metaData[0], 1 << metaData[1]];
          if (detectedTimeSig === null) detectedTimeSig = timeSignature;
          signatureMap.push({ pulse: currentTick, signature: timeSignature });
        } else if (
          metaType === META_TYPE.TRACK_NAME ||
          metaType === META_TYPE.TEXT_EVENT
        ) {
          trackName = decodeText(metaData);
        } else if (metaType === META_TYPE.END_OF_TRACK) {
          // End of track
          break;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx event
        const { value: sysExLen, bytesRead: sysExBytes } = readVarLen(
          bytes,
          offset,
        );
        offset += sysExBytes + sysExLen;
      } else {
        // Channel voice event
        const eventType = status & 0xf0;
        const channel = status & 0x0f;
        if (trackChannel === null) {
          trackChannel = channel;
        }

        if (
          eventType === CONTROL_TYPE.NOTE_ON ||
          eventType === CONTROL_TYPE.NOTE_OFF
        ) {
          const pitch = bytes[offset++];
          const velocity = bytes[offset++];
          const noteKey = `${channel}:${pitch}`;

          const isNoteOn = eventType === CONTROL_TYPE.NOTE_ON && velocity > 0;

          if (isNoteOn) {
            // If already active, close previous note
            const prev = activeNotes.get(noteKey);
            if (prev) {
              notes.push({
                channel,
                pitch,
                position: prev.position,
                duration: Math.max(1, currentTick - prev.position),
                velocity: prev.velocity,
              });
            }
            activeNotes.set(noteKey, { position: currentTick, velocity });
          } else {
            // Note off
            const start = activeNotes.get(noteKey);
            if (start) {
              activeNotes.delete(noteKey);
              notes.push({
                channel,
                pitch,
                position: start.position,
                duration: Math.max(1, currentTick - start.position),
                velocity: start.velocity,
              });
            }
          }
        } else if (eventType === CONTROL_TYPE.PROGRAM_CHANGE) {
          trackProgram = bytes[offset++];
        } else if (eventType === CONTROL_TYPE.CHANNEL_AFTERTOUCH) {
          offset += 1;
        } else {
          // CONTROLLER, PITCH_BEND, AFTERTOUCH (2 data bytes)
          offset += 2;
        }
      }
    }

    // Flush any still-active notes
    for (const [key, start] of activeNotes.entries()) {
      const [, pitchStr] = key.split(":");
      notes.push({
        channel: trackChannel ?? 0,
        pitch: parseInt(pitchStr, 10),
        position: start.position,
        duration: Math.max(
          PPQN.SemiQuaver || 240,
          currentTick - start.position,
        ),
        velocity: start.velocity,
      });
    }

    // Sort notes by position
    notes.sort((a, b) => a.position - b.position);

    tracks.push({
      name: trackName,
      channel: trackChannel,
      program: trackProgram,
      timeSignature,
      notes,
    });

    offset = chunkEnd;
  }

  return {
    format,
    division,
    bpm: detectedBpm ?? 120,
    timeSignature: detectedTimeSig ?? [4, 4],
    tempoMap,
    signatureMap,
    tracks,
  };
}
