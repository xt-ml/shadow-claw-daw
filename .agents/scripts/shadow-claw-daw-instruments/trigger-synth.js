/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { chokePreviousMonoVoice } from "./choke-previous-mono-voice.js";
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { createWavefolderCurve } from "../shadow-claw-daw-dsp/create-wavefolder-curve.js";
import { getPulseWave } from "./get-pulse-wave.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";
import { registerMonoVoice } from "./register-mono-voice.js";

/**
 * Subtractive & Unison Synthesizer Instrument (`synth` / `vaporisateur`).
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
export function triggerSynth(
  ctx,
  dest,
  note,
  when,
  params = {},
  bpm = 120,
  trackVolume = 1,
  options = {},
) {
  if (params.monophonic) {
    chokePreviousMonoVoice(dest, when);
  }

  const gate = Boolean(options?.gate);
  const pitch = note.pitch ?? 60;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );
  const durationSec = Math.max(
    0.05,
    pulsesToSeconds(note.duration ?? 240, bpm),
  );

  const waveform = params.waveform || "sawtooth";
  const cutoff = Math.max(20, Math.min(20000, params.cutoff || 1200));
  const resonance = Math.max(0.1, Math.min(30, params.resonance || 2));
  const attack = Math.max(0.005, params.attack || 0.01);
  const decay = Math.max(0.01, params.decay || 0.15);
  const sustain = Math.max(
    0,
    Math.min(1, params.sustain !== undefined ? params.sustain : 0.5),
  );
  const release = Math.max(0.02, params.release || 0.15);

  const freq = 440 * Math.pow(2, (pitch - 69) / 12);
  const releaseStart = when + durationSec;

  // Pitch Envelope (Attack Scoop + Release Sag)
  const pitchEnvSt = Number(params.pitchEnvAmount || 0);
  const pitchAttack = Math.max(0.002, Number(params.pitchAttack || 0.025));
  const pitchReleaseDropSt = Number(params.pitchReleaseDrop || 0);

  const applyPitchEnvelopeToOsc = (osc, baseFreq, baseDetuneCents = 0) => {
    if (pitchEnvSt !== 0) {
      const startFreq = Math.max(20, baseFreq * Math.pow(2, -pitchEnvSt / 12));
      osc.frequency.setValueAtTime(startFreq, when);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, when + pitchAttack);
    } else {
      osc.frequency.setValueAtTime(baseFreq, when);
    }
    if (pitchReleaseDropSt !== 0 && !gate) {
      const endFreq = Math.max(
        20,
        baseFreq * Math.pow(2, pitchReleaseDropSt / 12),
      );
      osc.frequency.setValueAtTime(baseFreq, releaseStart);
      osc.frequency.exponentialRampToValueAtTime(
        endFreq,
        releaseStart + release,
      );
    }
    if (baseDetuneCents !== 0 && osc.detune) {
      osc.detune.setValueAtTime(baseDetuneCents, when);
    }
  };

  // Pre-filter input node (optional Highpass + Horn Formant stage)
  const filterType = String(params.filterType || "lowpass").toLowerCase();
  const highpassCutoff = Number(
    params.highpassCutoff || (filterType === "horn" ? 540 : 20),
  );
  /** @type {BiquadFilterNode | null} */
  let preFilter = null;
  if (highpassCutoff > 25) {
    preFilter = ctx.createBiquadFilter();
    preFilter.type = "highpass";
    preFilter.frequency.setValueAtTime(highpassCutoff, when);
    preFilter.Q.setValueAtTime(0.85, when);
  }

  // Primary Filter (Lowpass / Bandpass / Highpass / Peaking / Horn Formant)
  const filter = ctx.createBiquadFilter();
  if (filterType === "horn") {
    filter.type = "peaking";
    filter.Q.setValueAtTime(Math.max(1.5, resonance * 0.6), when);
    if (filter.gain) filter.gain.setValueAtTime(9.0, when);
  } else if (
    filterType === "bandpass" ||
    filterType === "highpass" ||
    filterType === "peaking"
  ) {
    filter.type = filterType;
    filter.Q.setValueAtTime(resonance, when);
  } else {
    filter.type = "lowpass";
    filter.Q.setValueAtTime(resonance, when);
  }

  const baseFilterFreq =
    filterType === "horn"
      ? Number(params.formantFreq || cutoff || 2100)
      : cutoff;
  const filterEnvAmount = Number(params.filterEnvAmount || 0);
  const filterDecay = Math.max(0.01, Number(params.filterDecay || decay));

  if (filterEnvAmount !== 0) {
    const peakCutoff = Math.max(
      20,
      Math.min(20000, baseFilterFreq + filterEnvAmount),
    );
    filter.frequency.setValueAtTime(baseFilterFreq, when);
    filter.frequency.linearRampToValueAtTime(peakCutoff, when + attack);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(20, baseFilterFreq),
      when + attack + filterDecay,
    );
  } else {
    filter.frequency.setValueAtTime(baseFilterFreq, when);
  }

  /** @type {AudioNode} */
  const voiceTarget = preFilter || filter;
  if (preFilter) {
    preFilter.connect(filter);
  }

  // Unison Oscillator Stack (1..7 voices)
  const unisonCount = Math.max(
    1,
    Math.min(7, Math.round(Number(params.unisonCount || 1))),
  );
  const unisonDetune = Number(params.unisonDetune || 0);
  const baseDetune = Number(params.detune || 0);
  /** @type {OscillatorNode[]} */
  const unisonOscs = [];
  /** @type {AudioNode[]} */
  const unisonNodes = [];
  const unisonVoiceGain = 1 / Math.sqrt(unisonCount);

  for (let u = 0; u < unisonCount; u++) {
    const osc = ctx.createOscillator();
    if (waveform === "pulse") {
      try {
        const pw = getPulseWave(ctx, params.pulseWidth || 0.5);
        osc.setPeriodicWave(pw);
      } catch (_) {
        osc.type = "square";
      }
    } else {
      osc.type = waveform;
    }
    const spreadPos = unisonCount === 1 ? 0 : (u / (unisonCount - 1)) * 2 - 1;
    const voiceDetune = baseDetune + spreadPos * unisonDetune;
    applyPitchEnvelopeToOsc(osc, freq, voiceDetune);

    if (unisonCount > 1) {
      const uGain = ctx.createGain();
      uGain.gain.setValueAtTime(unisonVoiceGain, when);
      osc.connect(uGain);
      uGain.connect(voiceTarget);
      unisonNodes.push(uGain);
    } else {
      osc.connect(voiceTarget);
    }
    unisonOscs.push(osc);
  }
  const osc1 = unisonOscs[0];

  // Amp Gain ADSR Envelope
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);

  const peakVal = velocity;
  const sustainVal = Math.max(0.0001, peakVal * sustain);

  if (gate) {
    // Live MIDI: schedule full Attack -> Decay -> Sustain until handle.release()
    amp.gain.linearRampToValueAtTime(peakVal, when + attack);
    amp.gain.linearRampToValueAtTime(sustainVal, when + attack + decay);
  } else if (durationSec < attack) {
    // Note ends during Attack: ramp directly to interpolated attack level at releaseStart
    const releaseVal = Math.max(
      0.0001,
      0.0001 + (peakVal - 0.0001) * (durationSec / attack),
    );
    amp.gain.linearRampToValueAtTime(releaseVal, releaseStart);
    amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);
    amp.gain.linearRampToValueAtTime(0, releaseStart + release + 0.015);
  } else if (durationSec < attack + decay) {
    // Note ends during Decay: finish Attack, then ramp to interpolated decay level at releaseStart
    amp.gain.linearRampToValueAtTime(peakVal, when + attack);
    const releaseVal = Math.max(
      0.0001,
      peakVal + (sustainVal - peakVal) * ((durationSec - attack) / decay),
    );
    amp.gain.linearRampToValueAtTime(releaseVal, releaseStart);
    amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);
    amp.gain.linearRampToValueAtTime(0, releaseStart + release + 0.015);
  } else {
    // Full Attack -> Decay -> Sustain -> Release
    amp.gain.linearRampToValueAtTime(peakVal, when + attack);
    amp.gain.linearRampToValueAtTime(sustainVal, when + attack + decay);
    amp.gain.setValueAtTime(sustainVal, releaseStart);
    amp.gain.exponentialRampToValueAtTime(0.0001, releaseStart + release);
    amp.gain.linearRampToValueAtTime(0, releaseStart + release + 0.015);
  }

  // Secondary Oscillator (Osc 2)
  /** @type {OscillatorNode | null} */
  let osc2 = null;
  /** @type {GainNode | null} */
  let osc2Gain = null;
  if (
    params.osc2Waveform &&
    params.osc2Waveform !== "off" &&
    params.osc2Waveform !== "none"
  ) {
    osc2 = ctx.createOscillator();
    if (params.osc2Waveform === "pulse") {
      try {
        const pw = getPulseWave(ctx, params.pulseWidth || 0.5);
        osc2.setPeriodicWave(pw);
      } catch (_) {
        osc2.type = "square";
      }
    } else {
      osc2.type = params.osc2Waveform;
    }
    const osc2Oct = Number(params.osc2Octave || 0);
    const osc2Freq = freq * Math.pow(2, osc2Oct);
    applyPitchEnvelopeToOsc(osc2, osc2Freq, Number(params.osc2Detune || 0));
    osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(Number(params.osc2Mix ?? 0.35), when);
    osc2.connect(osc2Gain);
    osc2Gain.connect(voiceTarget);
    osc2.start(when);
  }

  // Sub Oscillator
  /** @type {OscillatorNode | null} */
  let subOsc = null;
  /** @type {GainNode | null} */
  let subGain = null;
  if (params.subMix && Number(params.subMix) > 0) {
    subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(freq * 0.5, when); // 1 octave below
    subGain = ctx.createGain();
    subGain.gain.setValueAtTime(Number(params.subMix), when);
    subOsc.connect(subGain);
    subGain.connect(voiceTarget);
    subOsc.start(when);
  }

  // Pressurized Air / Noise Layer
  /** @type {AudioBufferSourceNode | null} */
  let noiseSrc = null;
  /** @type {GainNode | null} */
  let noiseGain = null;
  if (params.noiseMix && Number(params.noiseMix) > 0) {
    noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = createNoiseBuffer(
      ctx,
      Math.max(0.5, durationSec + release + 0.1),
    );
    noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(Number(params.noiseMix) * 0.5, when);
    noiseSrc.connect(noiseGain);
    noiseGain.connect(voiceTarget);
    noiseSrc.start(when);
  }

  // Optional LFO (Pitch Vibrato / Filter Wobble)
  /** @type {OscillatorNode | null} */
  let lfoOsc = null;
  /** @type {GainNode | null} */
  let lfoGain = null;
  const lfoPitchDepth = Number(params.lfoPitchDepth || 0);
  if (lfoPitchDepth > 0) {
    lfoOsc = ctx.createOscillator();
    lfoOsc.type = params.lfoWaveform || "sine";
    lfoOsc.frequency.setValueAtTime(Number(params.lfoRate || 5.5), when);
    lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(lfoPitchDepth, when);
    lfoOsc.connect(lfoGain);
    for (const uOsc of unisonOscs) {
      if (uOsc.detune) lfoGain.connect(uOsc.detune);
    }
    if (osc2 && osc2.detune) lfoGain.connect(osc2.detune);
    lfoOsc.start(when);
  }

  // Optional internal Drive / WaveShaper stage
  /** @type {WaveShaperNode | null} */
  let driveShaper = null;
  const driveAmt = Number(params.drive || 0);
  if (driveAmt > 0.01 && typeof ctx.createWaveShaper === "function") {
    driveShaper = ctx.createWaveShaper();
    driveShaper.curve = createWavefolderCurve(driveAmt * 16, 1024);
    filter.connect(driveShaper);
    driveShaper.connect(amp);
  } else {
    filter.connect(amp);
  }
  amp.connect(dest);

  const stopTime = gate ? when + 30 : releaseStart + release + 0.05;
  for (const uOsc of unisonOscs) {
    uOsc.start(when);
    uOsc.stop(stopTime);
  }
  if (osc2) osc2.stop(stopTime);
  if (subOsc) subOsc.stop(stopTime);
  if (noiseSrc) noiseSrc.stop(stopTime);
  if (lfoOsc) lfoOsc.stop(stopTime);

  /** @type {AudioNode[]} */
  const nodesToDisconnect = [amp, filter, ...unisonNodes];
  if (driveShaper) nodesToDisconnect.push(driveShaper);
  if (preFilter) nodesToDisconnect.push(preFilter);
  if (osc2Gain) nodesToDisconnect.push(osc2Gain);
  if (subGain) nodesToDisconnect.push(subGain);
  if (noiseGain) nodesToDisconnect.push(noiseGain);
  if (lfoGain) nodesToDisconnect.push(lfoGain);

  /** @type {AudioScheduledSourceNode[]} */
  const sourcesToStop = [...unisonOscs];
  if (osc2) sourcesToStop.push(osc2);
  if (subOsc) sourcesToStop.push(subOsc);
  if (noiseSrc) sourcesToStop.push(noiseSrc);
  if (lfoOsc) sourcesToStop.push(lfoOsc);

  const handle = createVoiceHandle(
    nodesToDisconnect,
    sourcesToStop,
    stopTime,
    ctx,
  );
  if (params.monophonic) {
    registerMonoVoice(dest, handle);
  }
  let released = false;
  let currentDetune = Number(params.detune || 0);
  let currentOsc2Detune = Number(params.osc2Detune || 0);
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
        const curVal = Math.max(0.0001, Number(amp.gain.value ?? sustainVal));
        amp.gain.setValueAtTime(curVal, t);
      }
      amp.gain.exponentialRampToValueAtTime(0.0001, t + release);
      if (typeof amp.gain.linearRampToValueAtTime === "function") {
        amp.gain.linearRampToValueAtTime(0, t + release + 0.015);
      }
      const endT = t + release + 0.03;
      for (const uOsc of unisonOscs) {
        if (typeof uOsc.stop === "function") uOsc.stop(endT);
      }
      if (osc2 && typeof osc2.stop === "function") osc2.stop(endT);
      if (subOsc && typeof subOsc.stop === "function") subOsc.stop(endT);
      if (noiseSrc && typeof noiseSrc.stop === "function") noiseSrc.stop(endT);
      if (lfoOsc && typeof lfoOsc.stop === "function") lfoOsc.stop(endT);
    } catch (_) {}
  };
  handle.setPitchBend = (semitones = 0, now = ctx.currentTime) => {
    const bendCents = Number(semitones) * 100;
    try {
      for (const uOsc of unisonOscs) {
        if (uOsc.detune)
          uOsc.detune.setValueAtTime(currentDetune + bendCents, now);
      }
      if (osc2 && osc2.detune) {
        osc2.detune.setValueAtTime(currentOsc2Detune + bendCents, now);
      }
      if (subOsc && subOsc.detune) {
        subOsc.detune.setValueAtTime(bendCents, now);
      }
    } catch (_) {}
  };
  handle.updateParams = (nextParams = {}, now = ctx.currentTime) => {
    try {
      if (nextParams.cutoff !== undefined && filter.frequency) {
        const nextCutoff = Math.max(
          20,
          Math.min(20000, Number(nextParams.cutoff)),
        );
        if (typeof filter.frequency.setTargetAtTime === "function") {
          filter.frequency.setTargetAtTime(nextCutoff, now, 0.015);
        } else {
          filter.frequency.setValueAtTime(nextCutoff, now);
        }
      }
      if (nextParams.resonance !== undefined && filter.Q) {
        const nextQ = Math.max(0.1, Math.min(30, Number(nextParams.resonance)));
        if (typeof filter.Q.setTargetAtTime === "function") {
          filter.Q.setTargetAtTime(nextQ, now, 0.015);
        } else {
          filter.Q.setValueAtTime(nextQ, now);
        }
      }
      if (nextParams.detune !== undefined && osc1.detune) {
        const nextDetune = Number(nextParams.detune);
        if (typeof osc1.detune.setTargetAtTime === "function") {
          osc1.detune.setTargetAtTime(nextDetune, now, 0.015);
        } else {
          osc1.detune.setValueAtTime(nextDetune, now);
        }
      }
    } catch (_) {}
  };
  return handle;
}
