/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { SoundfontVoiceHandle } from "../shadow-claw-daw-soundfont/create-soundfont-voice-handle.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createVoiceHandle } from "./create-voice-handle.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";
import { triggerSoundfontNote } from "../shadow-claw-daw-soundfont/trigger-soundfont-note.js";

/**
 * General MIDI SoundFont Instrument.
 * Ported concepts from signal SoundFontSynth and openDAW SoundfontDeviceBox.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle | SoundfontVoiceHandle}
 */
export function triggerSoundfont(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
) {
  // Try real General MIDI SoundFont voice first
  const sfVoice = triggerSoundfontNote(
    ctx,
    dest,
    note,
    when,
    params,
    bpm,
    trackVolume,
  );
  if (sfVoice) {
    return sfVoice;
  }

  const pitch = note.pitch ?? 60;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );
  const program = Number(params.program ?? 0);
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);

  let waveType = "triangle";
  let attack = 0.01;
  let decay = 0.6;
  let sustain = 0.4;
  let release = 0.25;

  if (program < 8) {
    waveType = "triangle";
    attack = 0.005;
    decay = 1.2;
    sustain = 0.2;
    release = 0.3;
  } else if (program >= 24 && program < 32) {
    waveType = "sawtooth";
    attack = 0.008;
    decay = 0.8;
    sustain = 0.15;
    release = 0.2;
  } else if (program >= 32 && program < 40) {
    waveType = "triangle";
    attack = 0.01;
    decay = 0.4;
    sustain = 0.6;
    release = 0.15;
  } else if (program >= 40 && program < 48) {
    waveType = "sawtooth";
    attack = 0.12;
    decay = 0.4;
    sustain = 0.85;
    release = 0.45;
  } else if (program >= 56 && program < 64) {
    waveType = "sawtooth";
    attack = 0.04;
    decay = 0.3;
    sustain = 0.75;
    release = 0.25;
  }

  const osc = ctx.createOscillator();
  osc.type = /** @type {OscillatorType} */ (waveType);
  osc.frequency.setValueAtTime(f0, when);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const cutoff = program >= 40 ? 4500 : 2800;
  filter.frequency.setValueAtTime(cutoff, when);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(velocity, when + attack);
  amp.gain.linearRampToValueAtTime(velocity * sustain, when + attack + decay);

  const releaseStart = when + durationSec;
  amp.gain.setValueAtTime(velocity * sustain, releaseStart);
  amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);

  osc.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  osc.start(when);
  const stopTime = releaseStart + release + 0.05;
  osc.stop(stopTime);

  return createVoiceHandle([amp, filter], [osc], stopTime, ctx);
}
