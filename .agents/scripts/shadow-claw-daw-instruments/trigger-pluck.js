/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";

/**
 * Karplus-Strong Physical Plucked String Synthesizer.
 * Ported concepts from claw-daw PluckKarplusInstrument.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [_bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerPluck(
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
  const tone = Math.max(0.1, Math.min(1.0, Number(params.tone ?? 0.65)));
  const decay = Math.max(0.05, Math.min(1.0, Number(params.decay ?? 0.4)));
  const drive = Math.max(0.5, Number(params.drive ?? 1.1));
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);
  const period = 1.0 / Math.max(20, Math.min(10000, f0));

  const exciter = ctx.createBufferSource();
  const burstDur = Math.max(0.002, period);
  exciter.buffer = createNoiseBuffer(ctx, burstDur);

  const exciterGain = ctx.createGain();
  exciterGain.gain.setValueAtTime(velocity, when);
  exciterGain.gain.exponentialRampToValueAtTime(0.0001, when + burstDur);

  /** @type {DelayNode | null} */
  let delay = null;
  if (ctx.createDelay) {
    delay = ctx.createDelay(0.1);
    delay.delayTime.setValueAtTime(period, when);
  }

  const dampingFilter = ctx.createBiquadFilter();
  dampingFilter.type = "lowpass";
  const cutoff = 1200 + tone * 8000;
  dampingFilter.frequency.setValueAtTime(cutoff, when);

  const feedbackGain = ctx.createGain();
  const feedbackCoeff = 0.9 + decay * 0.085;
  feedbackGain.gain.setValueAtTime(feedbackCoeff, when);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(velocity * drive, when);
  const totalDecayTime = 0.25 + decay * 0.6;
  amp.gain.exponentialRampToValueAtTime(0.0001, when + totalDecayTime);

  exciter.connect(exciterGain);

  if (delay) {
    exciterGain.connect(delay);
    delay.connect(dampingFilter);
    dampingFilter.connect(feedbackGain);
    feedbackGain.connect(delay);
    dampingFilter.connect(amp);
  } else {
    exciterGain.connect(dampingFilter);
    dampingFilter.connect(amp);
  }
  amp.connect(dest);

  exciter.start(when);
  const stopTime = when + totalDecayTime + 0.05;
  exciter.stop(stopTime);

  /** @type {AudioNode[]} */
  const nodes = delay
    ? [amp, delay, dampingFilter, feedbackGain, exciterGain]
    : [amp, dampingFilter, feedbackGain, exciterGain];
  return createVoiceHandle(nodes, [exciter], stopTime, ctx);
}
