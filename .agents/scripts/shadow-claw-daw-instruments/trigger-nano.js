/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { chokePreviousMonoVoice } from "./choke-previous-mono-voice.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { createWavefolderCurve } from "../shadow-claw-daw-dsp/create-wavefolder-curve.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";
import { registerMonoVoice } from "./register-mono-voice.js";
import { sampleCache } from "./sample-cache.js";
import { synthesizeSfxBuffer } from "./synthesize-sfx-buffer.js";

/**
 * Chromatic Micro-Sampler Instrument.
 * Ported concepts from openDAW NanoDeviceBox.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {Record<string, any>} [params={}]
 * @param {number} [bpm=120]
 * @param {number} [trackVolume=1]
 * @returns {InstrumentVoiceHandle}
 */
export function triggerNano(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
) {
  if (params.monophonic) {
    chokePreviousMonoVoice(dest, when);
  }

  const pitch = note.pitch ?? 60;
  const samplePreset =
    params.samplePreset && params.samplePreset !== "none"
      ? String(params.samplePreset).toLowerCase()
      : null;
  const rootKey = Number(
    params.rootKey ?? (samplePreset === "dj-airhorn" ? 66 : 60),
  );
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const rate = Math.pow(2, (pitch - rootKey) / 12);
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );
  const attack = Math.max(0.001, Number(params.attack || 0.005));
  const release = Math.max(0.01, Number(params.release || 0.2));

  let cachedBuffer = sampleCache.get(pitch) || sampleCache.get(rootKey);
  if (!cachedBuffer && samplePreset) {
    cachedBuffer = synthesizeSfxBuffer(ctx, samplePreset, {
      duration: Math.max(0.85, durationSec + release),
    });
  }

  if (cachedBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = cachedBuffer;

    const pitchEnvSt = Number(params.pitchEnvAmount || 0);
    const pitchAttack = Math.max(0.002, Number(params.pitchAttack || 0.025));
    const pitchReleaseDropSt = Number(params.pitchReleaseDrop || 0);

    if (pitchEnvSt !== 0) {
      const startRate = Math.max(0.1, rate * Math.pow(2, -pitchEnvSt / 12));
      src.playbackRate.setValueAtTime(startRate, when);
      src.playbackRate.exponentialRampToValueAtTime(rate, when + pitchAttack);
    } else {
      src.playbackRate.setValueAtTime(rate, when);
    }
    if (pitchReleaseDropSt !== 0) {
      const endRate = Math.max(
        0.1,
        rate * Math.pow(2, pitchReleaseDropSt / 12),
      );
      src.playbackRate.setValueAtTime(rate, when + durationSec);
      src.playbackRate.exponentialRampToValueAtTime(
        endRate,
        when + durationSec + release,
      );
    }

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.linearRampToValueAtTime(velocity, when + attack);
    amp.gain.setValueAtTime(velocity, when + durationSec);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + durationSec + release);

    /** @type {AudioNode[]} */
    const extraNodes = [];
    /** @type {AudioNode} */
    let tail = src;

    const hpCutoff = Number(params.highpassCutoff || 20);
    if (hpCutoff > 25) {
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(hpCutoff, when);
      hp.Q.setValueAtTime(0.8, when);
      tail.connect(hp);
      tail = hp;
      extraNodes.push(hp);
    }

    const driveAmt = Number(params.drive || 0);
    if (driveAmt > 0.01 && typeof ctx.createWaveShaper === "function") {
      const shaper = ctx.createWaveShaper();
      shaper.curve = createWavefolderCurve(driveAmt * 14, 1024);
      tail.connect(shaper);
      tail = shaper;
      extraNodes.push(shaper);
    }

    tail.connect(amp);
    amp.connect(dest);

    src.start(when);
    const stopTime = when + durationSec + release + 0.05;
    src.stop(stopTime);

    const handle = createVoiceHandle(
      [amp, ...extraNodes],
      [src],
      stopTime,
      ctx,
    );
    if (params.monophonic) {
      registerMonoVoice(dest, handle);
    }
    return handle;
  }

  // Pure synthetic multi-sample tone fallback
  const f0 = 440 * Math.pow(2, (pitch - 69) / 12);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(f0, when);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(velocity, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + durationSec + 0.1);

  osc.connect(amp);
  amp.connect(dest);
  osc.start(when);
  const stopTime = when + durationSec + 0.12;
  osc.stop(stopTime);

  const handle = createVoiceHandle([amp], [osc], stopTime, ctx);
  if (params.monophonic) {
    registerMonoVoice(dest, handle);
  }
  return handle;
}
