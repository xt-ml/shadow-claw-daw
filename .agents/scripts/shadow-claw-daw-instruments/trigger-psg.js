/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { getPulseWave } from "./get-pulse-wave.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";

/**
 * YM2149 / AY-3-8910 Programmable Sound Generator (PSG) Chiptune Synth.
 * Ported concepts from fm1_open third_party/synth/psg.h & web/synth/psg.c.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @param {{ gate?: boolean }} [options={}]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerPsg(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
  options = {},
) {
  const gate = Boolean(options?.gate);
  const pitch = note.pitch ?? 60;
  const tune = Number(params.tune ?? 0);
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.04,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );
  const mode = String(params.mode || "ym").toLowerCase();
  const duty = Math.max(0.125, Math.min(0.875, Number(params.duty ?? 0.5)));
  const noisePeriod = Math.max(
    1,
    Math.min(31, Number(params.noisePeriod ?? 16)),
  );
  const arpSteps = Math.max(0, Math.round(Number(params.arpSteps ?? 0)));
  const attack = Math.max(0.002, Number(params.attack ?? 0.005));
  const decay = Math.max(0.02, Number(params.decay ?? 0.25));
  const sustain = Math.max(0.0, Math.min(1.0, Number(params.sustain ?? 0.6)));
  const release = Math.max(0.01, Number(params.release ?? 0.2));

  const f0 = 440 * Math.pow(2, (pitch + tune - 69) / 12);
  const releaseStart = when + durationSec;
  const stopTime = gate ? when + 30 : releaseStart + release + 0.04;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.linearRampToValueAtTime(velocity, when + attack);
  const sustainVal = Math.max(0.0001, velocity * sustain);
  amp.gain.linearRampToValueAtTime(sustainVal, when + attack + decay);
  if (!gate) {
    amp.gain.setValueAtTime(sustainVal, releaseStart);
    amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);
  }
  amp.connect(dest);

  /** @type {AudioNode[]} */
  const nodesToDisconnect = [amp];
  /** @type {AudioScheduledSourceNode[]} */
  const sourcesToStop = [];
  /** @type {OscillatorNode | null} */
  let osc = null;

  if (mode !== "noise") {
    osc = ctx.createOscillator();
    if (
      Math.abs(duty - 0.5) < 0.02 ||
      typeof ctx.createPeriodicWave !== "function"
    ) {
      osc.type = "square";
    } else {
      try {
        osc.setPeriodicWave(getPulseWave(ctx, duty));
      } catch (_) {
        osc.type = "square";
      }
    }
    osc.frequency.setValueAtTime(f0, when);

    if (arpSteps > 0) {
      const fArp = f0 * Math.pow(2, arpSteps / 12);
      const stepPeriod = 1 / 30;
      const numSteps = Math.min(32, Math.floor(durationSec / stepPeriod));
      for (let s = 1; s <= numSteps; s++) {
        osc.frequency.setValueAtTime(
          s % 2 === 1 ? fArp : f0,
          when + s * stepPeriod,
        );
      }
    }

    const toneGain = ctx.createGain();
    toneGain.gain.setValueAtTime(mode === "ay" ? 0.85 : 0.9, when);
    osc.connect(toneGain);
    toneGain.connect(amp);
    osc.start(when);
    osc.stop(stopTime);
    nodesToDisconnect.push(toneGain);
    sourcesToStop.push(osc);
  }

  if (mode === "noise" || mode === "mix") {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(
      ctx,
      Math.max(0.5, durationSec + release + 0.1),
    );
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(
      Math.max(250, Math.min(12000, 14000 / noisePeriod)),
      when,
    );
    filter.Q.setValueAtTime(1.8, when);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(mode === "mix" ? 0.35 : 0.85, when);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(amp);
    noise.start(when);
    noise.stop(stopTime);
    nodesToDisconnect.push(filter, nGain);
    sourcesToStop.push(noise);
  }

  const handle = createVoiceHandle(
    nodesToDisconnect,
    sourcesToStop,
    stopTime,
    ctx,
  );
  let released = false;
  handle.release = (releaseAt = ctx.currentTime) => {
    if (released) return;
    released = true;
    const t = Math.max(when, releaseAt);
    try {
      if (typeof amp.gain.cancelAndHoldAtTime === "function") {
        amp.gain.cancelAndHoldAtTime(t);
      } else {
        if (typeof amp.gain.cancelScheduledValues === "function") {
          amp.gain.cancelScheduledValues(t);
        }
        amp.gain.setValueAtTime(
          Math.max(0.0001, Number(amp.gain.value ?? sustainVal)),
          t,
        );
      }
      amp.gain.exponentialRampToValueAtTime(0.0001, t + release);
      const endT = t + release + 0.03;
      for (const src of sourcesToStop) {
        if (typeof src.stop === "function") src.stop(endT);
      }
    } catch (_) {}
  };
  handle.setPitchBend = (semitones = 0, now = ctx.currentTime) => {
    if (osc?.detune) {
      try {
        osc.detune.setValueAtTime(Number(semitones) * 100, now);
      } catch (_) {}
    }
  };
  return handle;
}
