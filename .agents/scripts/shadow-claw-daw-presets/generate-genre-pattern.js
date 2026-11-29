/** @import { DawNote, DawProject, DawTrack } from "../types.js" */
import { GENRE_TEMPLATES } from "./genre-templates.js";
import { INSTRUMENT_PRESETS } from "./instrument-presets.js";
import { stepToPpqn } from "../shadow-claw-daw/step-to-ppqn.js";

/** @type {Readonly<Record<string, any>>} */
const TECHNO_BASS_SYNTH_PARAMS = Object.freeze({
  waveform: "sawtooth",
  osc2Waveform: "square",
  osc2Octave: -1,
  osc2Detune: 8,
  osc2Mix: 0.45,
  subMix: 0.35,
  cutoff: 350,
  resonance: 6.0,
  filterEnvAmount: 3200,
  filterDecay: 0.12,
  attack: 0.008,
  decay: 0.16,
  sustain: 0.25,
  release: 0.08,
  drive: 0.35,
});

/**
 * Generates a starter multi-track DAW project pattern for the requested genre.
 *
 * @param {string} [genre="techno-bass"]
 * @returns {DawProject}
 */
export function generateGenrePattern(genre = "techno-bass") {
  const g = GENRE_TEMPLATES[genre] || GENRE_TEMPLATES["techno-bass"];
  const numSteps = (g.lengthBars || 2) * 16;

  /** @type {DawTrack} */
  const drumsTrack = {
    id: "trk_drums",
    name: "Drums",
    kind: "drums",
    volume: 0.85,
    pan: 0,
    mute: false,
    solo: false,
    params: {},
    notes: /** @type {DawNote[]} */ ([]),
  };

  const bassInstrument =
    genre === "trap"
      ? "808"
      : genre === "acid"
        ? "cubed"
        : genre === "ambient"
          ? "noise-pad"
          : "synth";

  const bassPresetKey =
    genre === "trap"
      ? "clean-808"
      : genre === "acid"
        ? "cubed-acid-classic"
        : genre === "ambient"
          ? "noise-air-pad"
          : genre === "techno-bass"
            ? null
            : "init-saw";

  const melodicInstrument =
    genre === "trap"
      ? "pluck"
      : genre === "ambient"
        ? "korpus"
        : genre === "synthwave"
          ? "neon"
          : "synth";

  const melodicPresetKey =
    genre === "trap"
      ? "pluck-guitarish"
      : genre === "ambient"
        ? "korpus-bowed-glass"
        : genre === "pop"
          ? "pop-pluck"
          : genre === "synthwave"
            ? "neon-cz-glass-keys"
            : "supersaw-lead";

  const bassTrack = {
    id: "trk_bass",
    name: genre === "trap" ? "808 Sub" : genre === "acid" ? "303 Acid" : "Bass",
    kind: "synth",
    instrument: bassInstrument,
    defaultPitch: 36,
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    params: {
      ...(bassPresetKey
        ? INSTRUMENT_PRESETS[bassPresetKey] || TECHNO_BASS_SYNTH_PARAMS
        : TECHNO_BASS_SYNTH_PARAMS),
    },
    notes: /** @type {Array<DawNote & { accent?: boolean }>} */ ([]),
  };

  /** @type {DawTrack} */
  const melodicTrack = {
    id: "trk_lead",
    name:
      genre === "pop"
        ? "Pluck"
        : genre === "trap"
          ? "Guitar Pluck"
          : genre === "ambient"
            ? "Bowed Glass"
            : "Lead",
    kind: "synth",
    instrument: melodicInstrument,
    defaultPitch: 60,
    volume: 0.72,
    pan: 0.15,
    mute: false,
    solo: false,
    params: {
      ...(INSTRUMENT_PRESETS[melodicPresetKey] ||
        INSTRUMENT_PRESETS["supersaw-lead"]),
    },
    notes: /** @type {DawNote[]} */ ([]),
  };

  if (genre === "techno-bass") {
    // 4-on-the-floor kick
    for (let s = 0; s < numSteps; s += 4) {
      drumsTrack.notes.push({
        position: stepToPpqn(s),
        duration: 240,
        pitch: 36,
        velocity: 1.0,
      });
    }
    // Off-beat open hats (steps 2, 6, 10, 14...)
    for (let s = 2; s < numSteps; s += 4) {
      drumsTrack.notes.push({
        position: stepToPpqn(s),
        duration: 240,
        pitch: 46,
        velocity: 0.75,
      });
    }
    // Rolling 16th closed hats (steps 1, 3, 5, 7...)
    for (let s = 0; s < numSteps; s++) {
      if (s % 2 === 1) {
        drumsTrack.notes.push({
          position: stepToPpqn(s),
          duration: 120,
          pitch: 42,
          velocity: 0.5,
        });
      }
    }
    // Clap on 4 and 12
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      drumsTrack.notes.push({
        position: stepToPpqn(base + 4),
        duration: 240,
        pitch: 39,
        velocity: 0.85,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 12),
        duration: 240,
        pitch: 39,
        velocity: 0.85,
      });
    }
    // 16th rolling techno bassline in D minor (D1 = 26, D2 = 38, F2 = 41, G2 = 43)
    const bassRhythm = [
      { step: 1, pitch: 38, vel: 0.85 },
      { step: 2, pitch: 38, vel: 0.9 },
      { step: 3, pitch: 38, vel: 0.85 },
      { step: 5, pitch: 38, vel: 0.85 },
      { step: 6, pitch: 38, vel: 0.9 },
      { step: 7, pitch: 41, vel: 0.85 }, // F2
      { step: 9, pitch: 38, vel: 0.85 },
      { step: 10, pitch: 38, vel: 0.9 },
      { step: 11, pitch: 38, vel: 0.85 },
      { step: 13, pitch: 43, vel: 0.9 }, // G2
      { step: 14, pitch: 41, vel: 0.85 },
      { step: 15, pitch: 38, vel: 0.8 },
    ];
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      for (const n of bassRhythm) {
        bassTrack.notes.push({
          position: stepToPpqn(base + n.step),
          duration: 200,
          pitch: n.pitch,
          velocity: n.vel,
        });
      }
    }
  } else if (genre === "pop" || genre === "house" || genre === "synthwave") {
    // Standard Pop / Starter pattern
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      // Kick on 0, 8, 10
      drumsTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 240,
        pitch: 36,
        velocity: 1.0,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 8),
        duration: 240,
        pitch: 36,
        velocity: 0.9,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 10),
        duration: 240,
        pitch: 36,
        velocity: 0.85,
      });
      // Snare on 4 and 12
      drumsTrack.notes.push({
        position: stepToPpqn(base + 4),
        duration: 240,
        pitch: 38,
        velocity: 0.9,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 12),
        duration: 240,
        pitch: 38,
        velocity: 0.9,
      });
      // 8th hats
      for (let s = 0; s < 16; s += 2) {
        drumsTrack.notes.push({
          position: stepToPpqn(base + s),
          duration: 200,
          pitch: 42,
          velocity: s % 4 === 0 ? 0.7 : 0.55,
        });
      }
      // Bass syncopated
      bassTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 480,
        pitch: 36, // C2
        velocity: 0.9,
      });
      bassTrack.notes.push({
        position: stepToPpqn(base + 6),
        duration: 360,
        pitch: 36,
        velocity: 0.8,
      });
      bassTrack.notes.push({
        position: stepToPpqn(base + 10),
        duration: 360,
        pitch: 39, // Eb2
        velocity: 0.85,
      });
      bassTrack.notes.push({
        position: stepToPpqn(base + 14),
        duration: 240,
        pitch: 41, // F2
        velocity: 0.85,
      });
      // Melodic Pluck notes
      melodicTrack.notes.push({
        position: stepToPpqn(base + 2),
        duration: 240,
        pitch: 60, // C4
        velocity: 0.75,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 6),
        duration: 240,
        pitch: 63, // Eb4
        velocity: 0.8,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 10),
        duration: 240,
        pitch: 67, // G4
        velocity: 0.85,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 14),
        duration: 240,
        pitch: 70, // Bb4
        velocity: 0.8,
      });
    }
  } else if (genre === "acid") {
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      // 4-on-the-floor kick
      for (let s = 0; s < 16; s += 4) {
        drumsTrack.notes.push({
          position: stepToPpqn(base + s),
          duration: 240,
          pitch: 36,
          velocity: 1.0,
        });
      }
      // Offbeat open hats
      for (let s = 2; s < 16; s += 4) {
        drumsTrack.notes.push({
          position: stepToPpqn(base + s),
          duration: 200,
          pitch: 46,
          velocity: 0.8,
        });
      }
      // Clap on 4 and 12
      drumsTrack.notes.push({
        position: stepToPpqn(base + 4),
        duration: 240,
        pitch: 39,
        velocity: 0.85,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 12),
        duration: 240,
        pitch: 39,
        velocity: 0.85,
      });

      // 303 Acid line with accents and slides
      const acidNotes = [
        { step: 0, pitch: 36, accent: true },
        { step: 1, pitch: 36, accent: false },
        { step: 2, pitch: 48, accent: false },
        { step: 3, pitch: 39, accent: true },
        { step: 5, pitch: 36, accent: false },
        { step: 6, pitch: 41, accent: true },
        { step: 7, pitch: 42, accent: false },
        { step: 8, pitch: 36, accent: true },
        { step: 10, pitch: 48, accent: true },
        { step: 12, pitch: 36, accent: true },
        { step: 14, pitch: 39, accent: false },
        { step: 15, pitch: 38, accent: false },
      ];
      for (const an of acidNotes) {
        bassTrack.notes.push({
          position: stepToPpqn(base + an.step),
          duration: 240,
          pitch: an.pitch,
          velocity: an.accent ? 1.0 : 0.75,
          accent: an.accent,
        });
      }
    }
  } else if (genre === "trap") {
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      // Trap Kick
      drumsTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 240,
        pitch: 36,
        velocity: 1.0,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 10),
        duration: 240,
        pitch: 36,
        velocity: 0.9,
      });
      // Half-time Snare on 8
      drumsTrack.notes.push({
        position: stepToPpqn(base + 8),
        duration: 240,
        pitch: 38,
        velocity: 0.95,
      });
      // Fast rolling hi-hats
      for (let s = 0; s < 16; s++) {
        drumsTrack.notes.push({
          position: stepToPpqn(base + s),
          duration: 120,
          pitch: 42,
          velocity: s % 2 === 0 ? 0.75 : 0.5,
        });
      }
      // 808 Sub with glide
      bassTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 960,
        pitch: 36, // C2
        velocity: 1.0,
      });
      bassTrack.notes.push({
        position: stepToPpqn(base + 10),
        duration: 720,
        pitch: 39, // Eb2
        velocity: 0.9,
      });
      // Melodic Pluck
      melodicTrack.notes.push({
        position: stepToPpqn(base + 2),
        duration: 360,
        pitch: 63,
        velocity: 0.8,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 6),
        duration: 360,
        pitch: 67,
        velocity: 0.85,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 12),
        duration: 480,
        pitch: 70,
        velocity: 0.8,
      });
    }
  } else if (genre === "ambient") {
    for (let b = 0; b < g.lengthBars; b++) {
      const base = b * 16;
      // Soft ride / chime
      drumsTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 480,
        pitch: 51,
        velocity: 0.4,
      });
      drumsTrack.notes.push({
        position: stepToPpqn(base + 8),
        duration: 480,
        pitch: 51,
        velocity: 0.35,
      });

      // Atmospheric Noise Pad chords
      bassTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 1920,
        pitch: 36,
        velocity: 0.7,
      });
      bassTrack.notes.push({
        position: stepToPpqn(base + 0),
        duration: 1920,
        pitch: 43,
        velocity: 0.65,
      });

      // Korpus bowed glass bells
      melodicTrack.notes.push({
        position: stepToPpqn(base + 4),
        duration: 960,
        pitch: 67,
        velocity: 0.6,
      });
      melodicTrack.notes.push({
        position: stepToPpqn(base + 12),
        duration: 960,
        pitch: 72,
        velocity: 0.65,
      });
    }
  }

  return {
    version: 1,
    name: `${genre.charAt(0).toUpperCase() + genre.slice(1)} Groove`,
    bpm: g.bpm,
    signature: g.signature,
    lengthBars: g.lengthBars,
    swing: g.swing,
    master: { volume: 0.8 },
    tracks: [drumsTrack, bassTrack, melodicTrack],
  };
}
