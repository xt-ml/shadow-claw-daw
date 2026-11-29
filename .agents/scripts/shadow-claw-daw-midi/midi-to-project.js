/** @import { DawProject, DawProjectInput, DawTrack, DawNote, TimeSignature } from "../types.js" */
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { barPulses } from "../shadow-claw-daw/bar-pulses.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { decodeMidiFile } from "./decode-midi-file.js";

/**
 * @typedef {object} MidiToProjectOptions
 * @property {string} [title] - Optional override title for the imported project
 * @property {string} [targetTrackId] - If specified, loads notes into that track only
 */

/**
 * Imports a Standard MIDI File into a ShadowClaw DAW project structure.
 * Rescales positions and durations from file TPQN to ShadowClaw PPQN (960).
 *
 * @param {ArrayBuffer | Uint8Array} input - Raw SMF binary bytes
 * @param {MidiToProjectOptions} [options={}] - Import options
 * @returns {DawProject} ShadowClaw Project
 */
export function midiToProject(input, options = {}) {
  const midi = decodeMidiFile(input);
  const scale = (PPQN.Quarter || 960) / midi.division;

  // Filter out tracks with notes
  const noteTracks = midi.tracks.filter((t) => t.notes && t.notes.length > 0);

  if (noteTracks.length === 0) {
    // Return empty starter project with imported BPM
    /** @type {DawProjectInput} */
    const emptyInput = {
      title:
        options.title ||
        midi.tracks.find((t) => t.name)?.name ||
        "Imported MIDI",
      bpm: midi.bpm,
      signature: midi.timeSignature || [4, 4],
    };
    return /** @type {DawProject} */ (
      createProject(/** @type {any} */ (emptyInput))
    );
  }

  /** @type {DawTrack[]} */
  const newTracks = [];
  /** @type {Set<string>} */
  const usedIds = new Set();
  let drumCount = 0;
  let synthCount = 0;
  let maxPulse = 0;

  for (const mt of noteTracks) {
    const isDrums = mt.channel === 9 || /drum|percussion|beat/i.test(mt.name);
    /** @type {string} */
    let trackId;
    if (isDrums) {
      drumCount++;
      trackId = drumCount === 1 ? "trk_drums" : `trk_drums_${drumCount}`;
    } else {
      synthCount++;
      trackId = `trk_synth_${synthCount}`;
    }
    while (usedIds.has(trackId)) {
      trackId = `${trackId}_${Math.random().toString(36).slice(2, 6)}`;
    }
    usedIds.add(trackId);

    /** @type {DawNote[]} */
    const scaledNotes = mt.notes.map((n) => {
      const pos = Math.round(n.position * scale);
      const dur = Math.max(60, Math.round(n.duration * scale));
      const end = pos + dur;
      if (end > maxPulse) maxPulse = end;

      let vel = typeof n.velocity === "number" ? n.velocity : 100;
      if (vel > 1.0) {
        vel = Math.min(1.0, Math.max(0.0, +(vel / 127).toFixed(3)));
      } else {
        vel = Math.min(1.0, Math.max(0.0, +vel.toFixed(3)));
      }

      return {
        position: pos,
        duration: dur,
        pitch: n.pitch,
        velocity: vel,
      };
    });

    const trackName =
      mt.name || (isDrums ? "Drums" : `Synth Track ${synthCount}`);

    /** @type {DawTrack} */
    const trackObj = {
      id: trackId,
      name: trackName,
      kind: isDrums ? "drums" : "synth",
      volume: 0.85,
      pan: 0,
      mute: false,
      solo: false,
      params: {},
      notes: scaledNotes,
    };

    if (!isDrums && mt.program !== null && mt.program !== undefined) {
      trackObj.instrument = "soundfont";
      trackObj.params = { program: mt.program };
    }

    newTracks.push(trackObj);
  }

  /** @type {TimeSignature} */
  const sig = midi.timeSignature || [4, 4];
  const pulsesPerBar = barPulses(sig);
  const lengthBars = Math.max(1, Math.ceil(maxPulse / pulsesPerBar));

  const projectTitle =
    options.title || midi.tracks.find((t) => t.name)?.name || "Imported MIDI";

  /** @type {Record<string, any>} */
  const extra = {};
  if (Array.isArray(midi.signatureMap) && midi.signatureMap.length > 1) {
    extra.signatureMap = midi.signatureMap;
  }
  if (Array.isArray(midi.tempoMap) && midi.tempoMap.length > 1) {
    extra.tempoMap = midi.tempoMap;
  }

  /** @type {DawProjectInput} */
  const projectInput = {
    title: projectTitle,
    bpm: midi.bpm,
    signature: sig,
    lengthBars,
    tracks: newTracks,
    ...extra,
  };
  return /** @type {DawProject} */ (
    createProject(/** @type {any} */ (projectInput))
  );
}
