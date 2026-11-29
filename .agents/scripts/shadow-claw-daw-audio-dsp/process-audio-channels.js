/** @import { DspProcessResult } from "../types.js" */
import { amplifyAudio } from "./amplify-audio.js";
import { applyNoiseReduction } from "../shadow-claw-daw-spectral-dsp/apply-noise-reduction.js";
import { applySpectralEdit } from "../shadow-claw-daw-spectral-dsp/apply-spectral-edit.js";
import { bakeClipGainAndFades } from "./bake-clip-gain-and-fades.js";
import { changeSpeedAudio } from "../shadow-claw-daw-time-dsp/change-speed-audio.js";
import { getDspBackend } from "./get-dsp-backend.js";
import { invertAudio } from "./invert-audio.js";
import { normalizeChannels } from "./normalize-channels.js";
import { normalizeLoudnessAudio } from "./normalize-loudness-audio.js";
import { normalizePeakAudio } from "./normalize-peak-audio.js";
import { pitchShiftAudio } from "../shadow-claw-daw-time-dsp/pitch-shift-audio.js";
import { removeClicksAudio } from "./remove-clicks-audio.js";
import { removeDcOffset } from "./remove-dc-offset.js";
import { reverseAudio } from "./reverse-audio.js";
import { timeStretchWsola } from "../shadow-claw-daw-time-dsp/time-stretch-wsola.js";
import { truncateSilenceAudio } from "../shadow-claw-daw-time-dsp/truncate-silence-audio.js";

/**
 * Unified offline channel DSP dispatcher. Checks pluggable custom backends first,
 * then executes the pure-JS implementation.
 *
 * @param {Float32Array[]} channels
 * @param {string} effect
 * @param {Record<string, any>} [params]
 * @param {number} [sampleRate=44100]
 * @returns {DspProcessResult}
 */
export function processAudioChannels(
  channels,
  effect,
  params = {},
  sampleRate = 44100,
) {
  const op = String(effect || "").toLowerCase();
  const customBackend = getDspBackend(op);
  if (customBackend) {
    return customBackend(channels, params, sampleRate);
  }

  switch (op) {
    case "normalize":
      return normalizePeakAudio(channels, params);
    case "amplify":
      return amplifyAudio(channels, params);
    case "loudness":
      return normalizeLoudnessAudio(channels, { ...params, sampleRate });
    case "remove_dc":
      return removeDcOffset(channels);
    case "invert":
      return invertAudio(channels);
    case "reverse":
      return reverseAudio(channels);
    case "click_removal":
      return removeClicksAudio(channels, params);
    case "fade_in": {
      const chs = normalizeChannels(channels);
      const durSec = (chs[0]?.length || 0) / (sampleRate || 44100);
      return bakeClipGainAndFades(
        chs,
        {
          gain: 1.0,
          fadeIn: params.durationSec ?? durSec,
          fadeInType: params.fadeInType || params.fadeType || "linear",
        },
        sampleRate,
      );
    }
    case "fade_out": {
      const chs = normalizeChannels(channels);
      const durSec = (chs[0]?.length || 0) / (sampleRate || 44100);
      return bakeClipGainAndFades(
        chs,
        {
          gain: 1.0,
          fadeOut: params.durationSec ?? durSec,
          fadeOutType: params.fadeOutType || params.fadeType || "linear",
        },
        sampleRate,
      );
    }
    case "bake_fades":
      return bakeClipGainAndFades(channels, params.clip || params, sampleRate);
    case "noise_reduction":
      return applyNoiseReduction(channels, params.noiseProfile, {
        ...params,
        sampleRate,
      });
    case "spectral_edit":
      return applySpectralEdit(channels, { ...params, sampleRate });
    case "change_tempo":
      return timeStretchWsola(channels, { ...params, sampleRate });
    case "change_pitch":
      return pitchShiftAudio(channels, { ...params, sampleRate });
    case "change_speed":
      return changeSpeedAudio(channels, params);
    case "truncate_silence":
      return truncateSilenceAudio(channels, { ...params, sampleRate });
    default:
      throw new Error(`Unsupported audio DSP effect: ${effect}`);
  }
}
