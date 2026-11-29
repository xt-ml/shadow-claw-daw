/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createVoiceHandle } from "./create-voice-handle.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";

/**
 * Cubed Roland TB-303 Acid Bassline Synthesizer.
 * Ported concepts from openDAW CubedDeviceBox.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote> & { accent?: boolean }} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerCubed(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
) {
  const pitch = note.pitch ?? 36;
  const tuningCents = Number(params.tuning || 0);
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );
  const isAccent = Boolean(note.accent || velocity > 0.85);
  const accentMult = isAccent ? Number(params.accent || 1.3) : 1.0;

  const f0 = 440 * Math.pow(2, (pitch + tuningCents / 100 - 69) / 12);
  const waveform = params.waveform === "square" ? "square" : "sawtooth";
  const baseCutoff = Math.max(
    40,
    Math.min(10000, Number(params.cutoff || 450)),
  );
  const resonance = Math.max(
    0.5,
    Math.min(25, Number(params.resonance || 8.0)),
  );
  const envMod = Math.max(0, Number(params.envMod || 2400)) * accentMult;
  const decay =
    Math.max(0.05, Number(params.decay || 0.25)) / (isAccent ? 1.25 : 1.0);

  const osc = ctx.createOscillator();
  osc.type = waveform;
  osc.frequency.setValueAtTime(f0, when);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.setValueAtTime(resonance, when);

  const peakCutoff = Math.min(18000, baseCutoff + envMod);
  filter.frequency.setValueAtTime(peakCutoff, when);
  filter.frequency.exponentialRampToValueAtTime(baseCutoff, when + decay);

  const amp = ctx.createGain();
  const peakGain = Math.min(1.0, velocity * accentMult);
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(peakGain, when + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + durationSec + 0.06);

  osc.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  const stopTime = when + durationSec + 0.08;
  osc.start(when);
  osc.stop(stopTime);

  return createVoiceHandle([amp, filter], [osc], stopTime, ctx);
}
