/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createVoiceHandle } from "./create-voice-handle.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";

/**
 * Casio CZ-101 Phase Distortion Synthesizer.
 * Ported concepts from openDAW NeonDeviceBox.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerNeon(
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
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);
  const detune = Number(params.detune ?? 8);
  const dcw = Math.max(0.0, Math.min(1.0, Number(params.dcw ?? 0.5)));
  const mode = (params.mode || "normal").toLowerCase();

  const osc1 = ctx.createOscillator();
  osc1.type = params.wave1?.includes("tri") ? "triangle" : "sawtooth";
  osc1.frequency.setValueAtTime(f0, when);

  const osc2 = ctx.createOscillator();
  osc2.type =
    params.wave2 === "pulse" || params.wave2 === "square"
      ? "square"
      : "sawtooth";
  const f2 = f0 * Math.pow(2, detune / 1200);
  osc2.frequency.setValueAtTime(f2, when);

  const dcwFilter = ctx.createBiquadFilter();
  dcwFilter.type = "lowpass";
  const cutoff = 300 + Math.pow(dcw, 1.8) * 9000;
  dcwFilter.frequency.setValueAtTime(cutoff, when);
  dcwFilter.Q.setValueAtTime(4.0, when);

  const amp = ctx.createGain();
  const attack = Math.max(0.005, Number(params.attack || 0.02));
  const release = Math.max(0.02, Number(params.release || 0.25));

  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(velocity, when + attack);
  const releaseStart = when + durationSec;
  amp.gain.setValueAtTime(velocity * 0.7, releaseStart);
  amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);

  /** @type {GainNode | null} */
  let ringGain = null;
  /** @type {GainNode | null} */
  let lineMix = null;
  if (mode === "ring") {
    ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0, when);
    osc1.connect(ringGain);
    try {
      osc2.connect(ringGain.gain);
    } catch (_) {
      osc2.connect(ringGain);
    }
    ringGain.connect(dcwFilter);
  } else {
    lineMix = ctx.createGain();
    lineMix.gain.setValueAtTime(0.5, when);
    osc1.connect(lineMix);
    osc2.connect(lineMix);
    lineMix.connect(dcwFilter);
  }

  dcwFilter.connect(amp);
  amp.connect(dest);

  const stopTime = releaseStart + release + 0.05;
  osc1.start(when);
  osc2.start(when);
  osc1.stop(stopTime);
  osc2.stop(stopTime);

  /** @type {AudioNode[]} */
  const nodes = [amp, dcwFilter];
  if (ringGain) nodes.push(ringGain);
  if (lineMix) nodes.push(lineMix);
  return createVoiceHandle(nodes, [osc1, osc2], stopTime, ctx);
}
