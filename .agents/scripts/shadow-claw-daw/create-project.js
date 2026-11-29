/** @import { DawProject, DawProjectInput } from "../types.js" */
import { GENRE_TEMPLATES } from "../shadow-claw-daw-presets/genre-templates.js";
import { generateGenrePattern } from "../shadow-claw-daw-presets/generate-genre-pattern.js";

/**
 * Creates a new DAW project from a template name or partial project overrides.
 *
 * @param {string | DawProjectInput} [template="basic-beat"]
 * @returns {DawProject}
 */
export function createProject(template = "basic-beat") {
  if (typeof template === "object" && template !== null) {
    const base = createProject(template.template || "empty");
    return {
      ...base,
      ...template,
      name: template.name || template.title || base.name,
      bpm: typeof template.bpm === "number" ? template.bpm : base.bpm,
      signature: Array.isArray(template.signature)
        ? template.signature
        : base.signature,
      lengthBars:
        typeof template.lengthBars === "number"
          ? template.lengthBars
          : base.lengthBars,
      swing: typeof template.swing === "number" ? template.swing : base.swing,
      metronome: template.metronome
        ? { ...base.metronome, ...template.metronome }
        : base.metronome || { enabled: false, volume: 0.8 },
      master: template.master
        ? { ...base.master, ...template.master }
        : base.master,
      midiMappings: Array.isArray(template.midiMappings)
        ? template.midiMappings
        : base.midiMappings,
      labels: Array.isArray(template.labels) ? template.labels : base.labels,
      tracks: Array.isArray(template.tracks) ? template.tracks : base.tracks,
    };
  }

  if (template === "empty") {
    return {
      version: 1,
      name: "Empty Project",
      bpm: 120,
      signature: [4, 4],
      lengthBars: 1,
      swing: 0,
      metronome: { enabled: false, volume: 0.8 },
      master: { volume: 0.8 },
      midiMappings: [],
      labels: [],
      tracks: [],
    };
  }

  if (template === "straight-beat") {
    return {
      version: 1,
      name: "Straight Beat",
      bpm: 120,
      signature: [4, 4],
      lengthBars: 1,
      swing: 0,
      metronome: { enabled: false, volume: 0.8 },
      master: { volume: 0.8 },
      tracks: [
        {
          id: "trk_drums",
          name: "Drums",
          kind: "drums",
          volume: 0.85,
          pan: 0,
          mute: false,
          solo: false,
          params: {},
          notes: [
            // Kick on beats 1 and 3
            { position: 0, duration: 240, pitch: 36, velocity: 1.0 },
            { position: 1920, duration: 240, pitch: 36, velocity: 0.95 },
            // Snare on beats 2 and 4
            { position: 960, duration: 240, pitch: 38, velocity: 0.9 },
            { position: 2880, duration: 240, pitch: 38, velocity: 0.9 },
            // Closed hat on every eighth note
            { position: 0, duration: 240, pitch: 42, velocity: 0.7 },
            { position: 480, duration: 240, pitch: 42, velocity: 0.6 },
            { position: 960, duration: 240, pitch: 42, velocity: 0.7 },
            { position: 1440, duration: 240, pitch: 42, velocity: 0.6 },
            { position: 1920, duration: 240, pitch: 42, velocity: 0.7 },
            { position: 2400, duration: 240, pitch: 42, velocity: 0.6 },
            { position: 2880, duration: 240, pitch: 42, velocity: 0.7 },
            { position: 3360, duration: 240, pitch: 42, velocity: 0.6 },
          ],
        },
        {
          id: "trk_bass",
          name: "Bass Synth",
          kind: "synth",
          defaultPitch: 36,
          volume: 0.75,
          pan: 0,
          mute: false,
          solo: false,
          params: {
            waveform: "sawtooth",
            cutoff: 800,
            resonance: 3,
            attack: 0.01,
            decay: 0.15,
            sustain: 0.4,
            release: 0.1,
          },
          notes: [
            // Root notes on off-beats
            { position: 480, duration: 480, pitch: 36, velocity: 0.85 }, // C2
            { position: 1440, duration: 480, pitch: 36, velocity: 0.8 },
            { position: 2400, duration: 480, pitch: 39, velocity: 0.85 }, // D#2
            { position: 3360, duration: 480, pitch: 41, velocity: 0.85 }, // F2
          ],
        },
      ],
    };
  }

  if (GENRE_TEMPLATES[template]) {
    return generateGenrePattern(template);
  }

  // "basic-beat" (Groovy starter with 20% swing & 16th hats)
  return {
    version: 1,
    name: "New Beat",
    bpm: 120,
    signature: [4, 4],
    lengthBars: 1,
    swing: 0.2,
    metronome: { enabled: false, volume: 0.8 },
    master: { volume: 0.8 },
    tracks: [
      {
        id: "trk_drums",
        name: "Drums",
        kind: "drums",
        volume: 0.85,
        pan: 0,
        mute: false,
        solo: false,
        params: {},
        notes: [
          // Kick on beats 1 and 3
          { position: 0, duration: 240, pitch: 36, velocity: 1.0 },
          { position: 1920, duration: 240, pitch: 36, velocity: 0.95 },
          // Snare on beats 2 and 4
          { position: 960, duration: 240, pitch: 38, velocity: 0.9 },
          { position: 2880, duration: 240, pitch: 38, velocity: 0.9 },
          // Closed hats across all 16 sixteenth steps (swung dynamically)
          { position: 0, duration: 240, pitch: 42, velocity: 0.75 },
          { position: 240, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 480, duration: 240, pitch: 42, velocity: 0.7 },
          { position: 720, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 960, duration: 240, pitch: 42, velocity: 0.75 },
          { position: 1200, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 1440, duration: 240, pitch: 42, velocity: 0.7 },
          { position: 1680, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 1920, duration: 240, pitch: 42, velocity: 0.75 },
          { position: 2160, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 2400, duration: 240, pitch: 42, velocity: 0.7 },
          { position: 2640, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 2880, duration: 240, pitch: 42, velocity: 0.75 },
          { position: 3120, duration: 240, pitch: 42, velocity: 0.55 },
          { position: 3360, duration: 240, pitch: 42, velocity: 0.7 },
          { position: 3600, duration: 240, pitch: 42, velocity: 0.55 },
        ],
      },
      {
        id: "trk_bass",
        name: "Bass Synth",
        kind: "synth",
        defaultPitch: 36,
        volume: 0.75,
        pan: 0,
        mute: false,
        solo: false,
        params: {
          waveform: "sawtooth",
          cutoff: 800,
          resonance: 3,
          attack: 0.01,
          decay: 0.15,
          sustain: 0.4,
          release: 0.1,
        },
        notes: [
          // Root notes on off-beats
          { position: 480, duration: 480, pitch: 36, velocity: 0.85 }, // C2
          { position: 1440, duration: 480, pitch: 36, velocity: 0.8 },
          { position: 2400, duration: 480, pitch: 39, velocity: 0.85 }, // D#2
          { position: 3360, duration: 480, pitch: 41, velocity: 0.85 }, // F2
        ],
      },
    ],
  };
}
