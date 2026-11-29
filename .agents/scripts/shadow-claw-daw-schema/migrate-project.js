/** @import { DawProject } from "../types.js" */
import { CHANNEL_ROLES } from "./channel-roles.js";

/**
 * Migrates a legacy v1 DAW project payload to the v2 schema with defaults and normalized velocities.
 *
 * @param {any} project
 * @returns {DawProject & Record<string, any>}
 */
export function migrateProject(project) {
  if (!project || typeof project !== "object") return project;
  const next = structuredClone(project);
  next.version = 2;
  if (!Array.isArray(next.tempoMap)) {
    next.tempoMap = [{ pulse: 0, bpm: Number(next.bpm) || 120 }];
  }
  if (!Array.isArray(next.signatureMap)) {
    next.signatureMap = [
      {
        pulse: 0,
        signature: Array.isArray(next.signature) ? next.signature : [4, 4],
      },
    ];
  }
  if (!Array.isArray(next.sections)) {
    next.sections = [];
  }
  next.meta = {
    title: next.name || "Untitled",
    artist: "ShadowClaw",
    year: new Date().getFullYear().toString(),
    genre: "Electronic",
    website: "https://xt-ml.github.io/shadow-claw-daw/",
    comment: "Created with ShadowClaw DAW",
    ...(next.meta || {}),
  };
  if (!next.metronome || typeof next.metronome !== "object") {
    next.metronome = { enabled: false, volume: 0.8 };
  }
  if (!next.master) next.master = { volume: 0.8 };
  if (!Array.isArray(next.midiMappings)) next.midiMappings = [];
  if (!Array.isArray(next.tracks)) next.tracks = [];

  for (const track of next.tracks) {
    if (!track.id) {
      track.id = `trk_${Math.random().toString(36).slice(2, 8)}`;
    }
    if (!track.kind && track.type) {
      track.kind = track.type;
    }
    if (!track.color) {
      track.color =
        track.kind === "drums"
          ? "#f59e0b"
          : track.kind === "audio"
            ? "#a78bfa"
            : "#80d4db";
    }
    if (!track.channelRole) {
      track.channelRole = CHANNEL_ROLES.REGULAR;
    }
    if (!Array.isArray(track.fx)) track.fx = [];
    if (!Array.isArray(track.midiFx)) track.midiFx = [];
    if (!Array.isArray(track.notes)) track.notes = [];
    if (!Array.isArray(track.audioClips)) track.audioClips = [];
    if (!Array.isArray(track.sends)) track.sends = [];
    if (!track.automation || typeof track.automation !== "object") {
      track.automation = {};
    }
    if (track.recordArm === undefined) track.recordArm = false;
    if (track.volume === undefined) track.volume = 0.8;
    if (track.pan === undefined) track.pan = 0.0;
    if (track.mute === undefined) track.mute = false;
    if (track.solo === undefined) track.solo = false;
    if (!track.midiInput || typeof track.midiInput !== "object") {
      track.midiInput = { deviceId: null, channel: "omni", enabled: true };
    }
    if (!track.midiOutput || typeof track.midiOutput !== "object") {
      track.midiOutput = { deviceId: null, channel: 1, enabled: false };
    }

    // Normalize legacy velocities > 1.0
    for (const note of track.notes) {
      if (typeof note.velocity === "number" && note.velocity > 1.0) {
        note.velocity = Math.min(
          1.0,
          Math.max(0.0, +(note.velocity / 127).toFixed(3)),
        );
      }
    }
  }
  return next;
}
