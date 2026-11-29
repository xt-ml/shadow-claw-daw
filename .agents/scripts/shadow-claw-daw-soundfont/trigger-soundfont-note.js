/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { SoundfontVoiceHandle } from "./create-soundfont-voice-handle.js" */
import { createSoundfontVoiceHandle } from "./create-soundfont-voice-handle.js";
import { ensureBundledSoundfontLoaded } from "./ensure-bundled-soundfont-loaded.js";
import { findPresetIndex } from "./find-preset-index.js";
import { findRegionForNote } from "./find-region-for-note.js";
import { getOrCreateAudioBuffer } from "./get-or-create-audio-buffer.js";
import { getSoundfont } from "./get-soundfont.js";
import { resolveGmProgram } from "./resolve-gm-program.js";

/**
 * Trigger a melodic General MIDI SoundFont note on a Web Audio graph.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @param {number} [trackPan=0]
 * @returns {SoundfontVoiceHandle | null}
 */
export function triggerSoundfontNote(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
  trackPan = 0,
) {
  const pitch = note.pitch ?? 60;
  const velocity = Math.max(
    0.01,
    Math.min(1.0, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.05,
    ((note.duration ?? 240) / 960) * (60 / bpm),
  );

  const sf =
    getSoundfont("gm") ||
    getSoundfont("default") ||
    ensureBundledSoundfontLoaded("gm");
  if (!sf || !sf.presets || sf.presets.length === 0) return null;

  let program = 0;
  if (params.program !== undefined) {
    program = Number(params.program);
  } else if (params.instrument) {
    program = resolveGmProgram(params.instrument);
  }

  // Resolve preset by MIDI bank & program number (not raw preset array index)
  const presetIndex = findPresetIndex(sf, program, params.bank ?? 0);
  const region = findRegionForNote(
    sf,
    presetIndex,
    pitch,
    Math.round(velocity * 127),
  );
  if (!region) return null;

  const sample = sf.samples[region.sampleIndex];
  if (!sample) return null;

  const audioBuf = getOrCreateAudioBuffer(ctx, sample);
  if (!audioBuf) return null;

  const src = ctx.createBufferSource();
  src.buffer = audioBuf;

  const sampleSr = sample.sampleRate || 44100;
  const loopStart = region.loopStart ?? sample.loopStart ?? 0;
  const loopEnd = region.loopEnd ?? sample.loopEnd ?? 0;
  src.loop = region.loopMode !== 0 && loopEnd > loopStart;
  if (src.loop) {
    src.loopStart = loopStart / sampleSr;
    src.loopEnd = loopEnd / sampleSr;
  }

  // AudioBuffer.sampleRate already handles sample-rate conversion to ctx.sampleRate;
  // playbackRate only applies semitone/cent pitch transposition relative to rootKey.
  const semis = pitch - region.rootKey + (region.tuningSemis || 0);
  const pitchRatio = Math.pow(2.0, semis / 12.0);
  src.playbackRate.setValueAtTime(pitchRatio, when);

  const gain = ctx.createGain();
  const attack = Math.max(0.001, region.attack);
  const decay = Math.max(0.005, region.decay);
  const sustainLevel =
    Math.max(0.0001, Math.min(1.0, region.sustain)) * velocity;
  const release = Math.max(0.01, region.release);

  const attackEnd = when + attack;
  const decayEnd = attackEnd + decay;
  const releaseStart = when + durationSec;

  gain.gain.setValueAtTime(0.0001, when);
  if (releaseStart <= attackEnd) {
    const frac = Math.max(0, Math.min(1, durationSec / attack));
    const releaseLevel = Math.max(0.0001, 0.0001 + (velocity - 0.0001) * frac);
    gain.gain.linearRampToValueAtTime(releaseLevel, releaseStart);
    gain.gain.linearRampToValueAtTime(0.0001, releaseStart + release);
  } else if (releaseStart < decayEnd) {
    gain.gain.linearRampToValueAtTime(velocity, attackEnd);
    const frac = Math.max(0, Math.min(1, (releaseStart - attackEnd) / decay));
    const releaseLevel = Math.max(
      0.0001,
      velocity + (sustainLevel - velocity) * frac,
    );
    gain.gain.linearRampToValueAtTime(releaseLevel, releaseStart);
    gain.gain.linearRampToValueAtTime(0.0001, releaseStart + release);
  } else {
    gain.gain.linearRampToValueAtTime(velocity, attackEnd);
    gain.gain.linearRampToValueAtTime(sustainLevel, decayEnd);
    gain.gain.setValueAtTime(sustainLevel, releaseStart);
    gain.gain.linearRampToValueAtTime(0.0001, releaseStart + release);
  }

  /** @type {StereoPannerNode | null} */
  let panNode = null;
  const panVal = Math.max(-1, Math.min(1, (region.pan || 0) + trackPan));
  if (typeof ctx.createStereoPanner === "function" && panVal !== 0) {
    panNode = ctx.createStereoPanner();
    panNode.pan.setValueAtTime(panVal, when);
  }

  if (panNode) {
    src.connect(gain);
    gain.connect(panNode);
    panNode.connect(dest);
  } else {
    src.connect(gain);
    gain.connect(dest);
  }

  src.start(when);
  const stopTime = releaseStart + release + 0.05;
  try {
    src.stop(stopTime);
  } catch (_) {}

  /** @type {AudioNode[]} */
  const nodesToDisconnect = panNode ? [gain, panNode] : [gain];
  return createSoundfontVoiceHandle(nodesToDisconnect, [src], stopTime, ctx);
}
