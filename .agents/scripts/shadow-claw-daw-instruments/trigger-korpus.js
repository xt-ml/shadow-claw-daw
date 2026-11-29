/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createVoiceHandle } from "./create-voice-handle.js";

/**
 * Physical Modeling Resonator Synthesizer.
 * Ported concepts from openDAW KorpusDeviceBox.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [_bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerKorpus(
  ctx,
  dest,
  note,
  when,
  params = {},
  _bpm = 120,
  trackVolume = 1,
) {
  const pitch = note.pitch ?? 60;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);
  const exciterType = params.exciter || "strike";
  const intensity = Math.max(
    0.1,
    Math.min(1.0, Number(params.intensity ?? 0.6)),
  );
  const damping = Math.max(0.05, Math.min(1.0, Number(params.damping ?? 0.5)));

  const exciter = ctx.createOscillator();
  if (exciterType === "bow" || exciterType === "breath") {
    exciter.type = "sawtooth";
  } else {
    exciter.type = "triangle";
  }
  exciter.frequency.setValueAtTime(f0, when);

  const exciterGain = ctx.createGain();
  const exciterDur = exciterType === "strike" ? 0.02 : 0.15;
  exciterGain.gain.setValueAtTime(velocity * intensity, when);
  exciterGain.gain.exponentialRampToValueAtTime(0.0001, when + exciterDur);

  const resFilter = ctx.createBiquadFilter();
  resFilter.type = "bandpass";
  resFilter.frequency.setValueAtTime(f0, when);
  resFilter.Q.setValueAtTime(25.0 * (1.1 - damping), when);

  const amp = ctx.createGain();
  const decayTime = 0.3 + (1.0 - damping) * 1.5;
  amp.gain.setValueAtTime(velocity, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + decayTime);

  exciter.connect(exciterGain);
  exciterGain.connect(resFilter);
  resFilter.connect(amp);
  amp.connect(dest);

  exciter.start(when);
  const stopTime = when + decayTime + 0.05;
  exciter.stop(stopTime);

  return createVoiceHandle(
    [amp, exciterGain, resFilter],
    [exciter],
    stopTime,
    ctx,
  );
}
