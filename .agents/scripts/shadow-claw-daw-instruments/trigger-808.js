/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createVoiceHandle } from "./create-voice-handle.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";

/**
 * 808 Sub Bass with pitch glide/portamento and harmonics softclip drive.
 * Ported concepts from claw-daw.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function trigger808(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
) {
  const pitch = note.pitch ?? 36;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 480, bpm),
  );
  const preset = (params.preset || "clean").toLowerCase();
  const decay = Math.max(0.1, Number(params.decay || 0.85));
  const drive = Math.max(0.5, Number(params.drive || 1.15));
  const glide = Math.max(0.0, Number(params.glide ?? 0.05));
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);

  let harm2 = 0.1;
  let harm3 = 0.04;
  if (preset === "dist" || preset === "dirty") {
    harm2 = 0.22;
    harm3 = 0.1;
  } else if (preset === "growl" || preset === "grit") {
    harm2 = 0.18;
    harm3 = 0.18;
  }

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(velocity, when + 0.004);
  const decayEnd = when + Math.max(durationSec, decay);
  amp.gain.exponentialRampToValueAtTime(0.0001, decayEnd + 0.05);

  /** @type {WaveShaperNode | null} */
  let driveNode = null;
  if (ctx.createWaveShaper) {
    driveNode = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) {
      const x = i / 256 - 1;
      curve[i] = Math.tanh(x * drive);
    }
    driveNode.curve = curve;
  }

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const toneCutoff = 180 + Math.max(0.1, Number(params.tone || 0.6)) * 2400;
  filter.frequency.setValueAtTime(toneCutoff, when);

  const osc1 = ctx.createOscillator();
  osc1.type = "sine";
  if (glide > 0) {
    const glideFrom = f0 * 1.5;
    osc1.frequency.setValueAtTime(glideFrom, when);
    osc1.frequency.exponentialRampToValueAtTime(f0, when + glide);
  } else {
    osc1.frequency.setValueAtTime(f0, when);
  }

  const osc2 = ctx.createOscillator();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(f0 * 2, when);
  const gain2 = ctx.createGain();
  gain2.gain.setValueAtTime(harm2, when);
  osc2.connect(gain2);

  const osc3 = ctx.createOscillator();
  osc3.type = "sine";
  osc3.frequency.setValueAtTime(f0 * 3, when);
  const gain3 = ctx.createGain();
  gain3.gain.setValueAtTime(harm3, when);
  osc3.connect(gain3);

  osc1.connect(filter);
  gain2.connect(filter);
  gain3.connect(filter);

  if (driveNode) {
    filter.connect(driveNode);
    driveNode.connect(amp);
  } else {
    filter.connect(amp);
  }
  amp.connect(dest);

  const stopTime = decayEnd + 0.08;
  osc1.start(when);
  osc2.start(when);
  osc3.start(when);
  osc1.stop(stopTime);
  osc2.stop(stopTime);
  osc3.stop(stopTime);

  /** @type {AudioNode[]} */
  const nodes = driveNode
    ? [amp, driveNode, filter, gain2, gain3]
    : [amp, filter, gain2, gain3];
  return createVoiceHandle(nodes, [osc1, osc2, osc3], stopTime, ctx);
}
