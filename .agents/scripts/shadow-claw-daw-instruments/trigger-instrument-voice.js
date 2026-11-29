/** @import { AudioContextLike, DawNote, VoiceHandle } from "../types.js" */
import { trigger808 } from "./trigger-808.js";
import { triggerCubed } from "./trigger-cubed.js";
import { triggerDrumSoundfont } from "../shadow-claw-daw-soundfont/trigger-drum-soundfont.js";
import { triggerDrums } from "./trigger-drums.js";
import { triggerKorpus } from "./trigger-korpus.js";
import { triggerNano } from "./trigger-nano.js";
import { triggerNeon } from "./trigger-neon.js";
import { triggerNoisePad } from "./trigger-noise-pad.js";
import { triggerPluck } from "./trigger-pluck.js";
import { triggerPsg } from "./trigger-psg.js";
import { triggerSoundfont } from "./trigger-soundfont.js";
import { triggerSynth } from "./trigger-synth.js";
import { triggerTubular } from "./trigger-tubular.js";

/**
 * @typedef {object} InstrumentTriggerEvent
 * @property {string} [trackInstrument]
 * @property {Record<string, any>} [trackParams]
 * @property {string} [trackKind]
 * @property {string} [instrument]
 * @property {number} [trackVolume]
 * @property {number} [trackPan]
 * @property {Partial<DawNote> & { accent?: boolean }} note
 * @property {boolean} [gate]
 */

/**
 * Route a playback event to the appropriate Web Audio instrument or SoundFont synthesizer.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {InstrumentTriggerEvent} event
 * @param {number} when
 * @param {number} [bpm=120]
 * @returns {VoiceHandle | null}
 */
export function triggerInstrumentVoice(ctx, dest, event, when, bpm = 120) {
  const inst = (
    event.trackInstrument ||
    event.trackParams?.instrument ||
    event.trackKind ||
    event.instrument ||
    "synth"
  ).toLowerCase();
  const trackVol = event.trackVolume ?? 1;
  const trackPan = event.trackPan ?? 0;
  const params = event.trackParams || {};

  switch (inst) {
    case "none":
      return null;
    case "drums":
    case "playfield":
      if (
        event.trackInstrument === "soundfont" ||
        params.kit === "soundfont" ||
        params.kit === "rock-kit" ||
        params.kit === "acoustic" ||
        params.instrument === "soundfont" ||
        params.source === "soundfont"
      ) {
        const sfDrumVoice = triggerDrumSoundfont(
          ctx,
          dest,
          event.note,
          when,
          trackVol,
          trackPan,
        );
        if (sfDrumVoice) return sfDrumVoice;
      }
      return triggerDrums(
        ctx,
        dest,
        event.note,
        when,
        trackVol,
        trackPan,
        params,
      );
    case "808":
      return trigger808(ctx, dest, event.note, when, params, bpm, trackVol);
    case "cubed":
      return triggerCubed(ctx, dest, event.note, when, params, bpm, trackVol);
    case "pluck":
      return triggerPluck(ctx, dest, event.note, when, params, bpm, trackVol);
    case "tubular":
      return triggerTubular(
        ctx,
        dest,
        event.note,
        when,
        params,
        bpm,
        trackVol,
        {
          gate: Boolean(event.gate),
        },
      );
    case "psg":
      return triggerPsg(ctx, dest, event.note, when, params, bpm, trackVol, {
        gate: Boolean(event.gate),
      });
    case "neon":
      return triggerNeon(ctx, dest, event.note, when, params, bpm, trackVol);
    case "noise-pad":
    case "noisepad":
      return triggerNoisePad(
        ctx,
        dest,
        event.note,
        when,
        params,
        bpm,
        trackVol,
      );
    case "korpus":
      return triggerKorpus(ctx, dest, event.note, when, params, bpm, trackVol);
    case "nano":
      return triggerNano(ctx, dest, event.note, when, params, bpm, trackVol);
    case "soundfont":
      if (
        event.trackKind === "drums" ||
        params.kit === "soundfont" ||
        params.kit === "rock-kit" ||
        params.kit === "acoustic" ||
        params.isDrum
      ) {
        const sfDrumVoice = triggerDrumSoundfont(
          ctx,
          dest,
          event.note,
          when,
          trackVol,
          trackPan,
        );
        if (sfDrumVoice) return sfDrumVoice;
      }
      return triggerSoundfont(
        ctx,
        dest,
        event.note,
        when,
        params,
        bpm,
        trackVol,
      );
    case "vaporisateur":
    case "synth":
    default:
      return triggerSynth(ctx, dest, event.note, when, params, bpm, trackVol, {
        gate: Boolean(event.gate),
      });
  }
}
