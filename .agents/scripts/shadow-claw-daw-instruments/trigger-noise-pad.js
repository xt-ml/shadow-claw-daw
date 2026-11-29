/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";

/**
 * Atmospheric Ambient Texture Pad Synthesizer.
 * Ported concepts from claw-daw NoisePadInstrument.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerNoisePad(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
) {
  const pitch = note.pitch ?? 60;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(0.2, pulsesToSeconds(note.duration ?? 480, bpm));
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);

  const attack = Math.max(0.05, Number(params.attack || 0.6));
  const decay = Math.max(0.05, Number(params.decay || 0.6));
  const sustain = Math.max(0.0, Math.min(1.0, Number(params.sustain ?? 0.7)));
  const release = Math.max(0.1, Number(params.release || 0.9));
  const texture = Math.max(0.0, Math.min(1.0, Number(params.texture ?? 0.25)));

  const oscL = ctx.createOscillator();
  oscL.type = "sine";
  oscL.frequency.setValueAtTime(f0, when);

  const oscR = ctx.createOscillator();
  oscR.type = "sine";
  const detuneHz = f0 * (Math.pow(2, 6 / 1200) - 1);
  oscR.frequency.setValueAtTime(f0 + detuneHz, when);

  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, durationSec + release + 0.5);

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(Math.min(12000, f0 * 2), when);
  noiseFilter.Q.setValueAtTime(1.5, when);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(texture * 0.35, when);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(
    velocity * (1.0 - texture * 0.4),
    when + attack,
  );
  amp.gain.linearRampToValueAtTime(velocity * sustain, when + attack + decay);

  const releaseStart = when + durationSec;
  amp.gain.setValueAtTime(velocity * sustain, releaseStart);
  amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);

  oscL.connect(amp);
  oscR.connect(amp);
  noiseGain.connect(amp);
  amp.connect(dest);

  const stopTime = releaseStart + release + 0.1;
  oscL.start(when);
  oscR.start(when);
  noise.start(when);
  oscL.stop(stopTime);
  oscR.stop(stopTime);
  noise.stop(stopTime);

  return createVoiceHandle(
    [amp, noiseFilter, noiseGain],
    [oscL, oscR, noise],
    stopTime,
    ctx,
  );
}
