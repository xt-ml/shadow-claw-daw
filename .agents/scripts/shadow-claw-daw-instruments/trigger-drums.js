/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { SoundfontVoiceHandle } from "../shadow-claw-daw-soundfont/create-soundfont-voice-handle.js" */
/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { sampleCache } from "./sample-cache.js";
import { triggerDrumSoundfont } from "../shadow-claw-daw-soundfont/trigger-drum-soundfont.js";

/**
 * Trigger a drum/percussion hit using cached samples, SoundFont drums, or procedural Web Audio synthesis.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {number} [trackVolume=1]
 * @param {number} [trackPan=0]
 * @param {Record<string, any>} [params={}]
 * @returns {InstrumentVoiceHandle | SoundfontVoiceHandle}
 */
export function triggerDrums(
  ctx,
  dest,
  note,
  when,
  trackVolume = 1,
  trackPan = 0,
  params = {},
) {
  const pitch = note.pitch ?? 36;
  const velocity = Math.max(
    0.01,
    Math.min(1, (note.velocity ?? 0.8) * trackVolume),
  );

  // If a decoded sample exists for this pitch, play it with preference
  const cachedBuffer = sampleCache.get(pitch);
  if (cachedBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = cachedBuffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(velocity, when);
    src.connect(gain);
    gain.connect(dest);
    src.start(when);
    const stopTime = when + (cachedBuffer.duration || 1);
    try {
      src.stop(stopTime);
    } catch (_) {}
    return createVoiceHandle([gain], [src], stopTime, ctx);
  }

  // If explicitly configured for SoundFont drum kit samples, use triggerDrumSoundfont
  if (
    params?.kit === "soundfont" ||
    params?.kit === "rock-kit" ||
    params?.kit === "acoustic" ||
    params?.source === "soundfont" ||
    params?.instrument === "soundfont"
  ) {
    const sfDrumVoice = triggerDrumSoundfont(
      ctx,
      dest,
      note,
      when,
      trackVolume,
      trackPan,
    );
    if (sfDrumVoice) {
      return sfDrumVoice;
    }
  }

  // Pure Web Audio procedural synthesizers for drums (Playfield 12-Drum kit)
  switch (pitch) {
    case 36: {
      // 36: Kick drum - pitch-dropped sine wave + snappy transient
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";

      osc.frequency.setValueAtTime(160, when);
      osc.frequency.exponentialRampToValueAtTime(36, when + 0.08);

      gain.gain.setValueAtTime(velocity, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.28);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.29);
      return createVoiceHandle([gain], [osc], when + 0.29, ctx);
    }

    case 37: {
      // 37: Side stick / Rimshot - high resonant wooden click
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(450, when);
      osc.frequency.exponentialRampToValueAtTime(200, when + 0.02);

      gain.gain.setValueAtTime(velocity * 0.9, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.04);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.05);
      return createVoiceHandle([gain], [osc], when + 0.05, ctx);
    }

    case 38: {
      // 38: Snare drum - tone oscillator + filtered noise burst
      const toneOsc = ctx.createOscillator();
      const toneGain = ctx.createGain();
      toneOsc.type = "sine";
      toneOsc.frequency.setValueAtTime(185, when);
      toneOsc.frequency.exponentialRampToValueAtTime(80, when + 0.06);

      toneGain.gain.setValueAtTime(velocity * 0.65, when);
      toneGain.gain.exponentialRampToValueAtTime(0.001, when + 0.12);

      toneOsc.connect(toneGain);
      toneGain.connect(dest);
      toneOsc.start(when);
      toneOsc.stop(when + 0.13);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.2);
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(1200, when);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(velocity * 0.85, when);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, when + 0.18);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(dest);
      noise.start(when);
      noise.stop(when + 0.19);
      return createVoiceHandle(
        [toneGain, filter, noiseGain],
        [toneOsc, noise],
        when + 0.19,
        ctx,
      );
    }

    case 39: {
      // 39: Hand Clap - 3 rapid micro-bursts of noise followed by decay
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.3);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1100, when);
      filter.Q.setValueAtTime(2.5, when);

      const gain = ctx.createGain();
      const v = velocity * 0.7;
      gain.gain.setValueAtTime(0, when);
      gain.gain.setValueAtTime(v, when + 0.001);
      gain.gain.setValueAtTime(v * 0.2, when + 0.012);
      gain.gain.setValueAtTime(v * 0.9, when + 0.014);
      gain.gain.setValueAtTime(v * 0.2, when + 0.024);
      gain.gain.setValueAtTime(v, when + 0.026);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.22);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(when);
      noise.stop(when + 0.23);
      return createVoiceHandle([filter, gain], [noise], when + 0.23, ctx);
    }

    case 41:
    case 45:
    case 48: {
      // 41: Low Tom, 45: Mid Tom, 48: High Tom
      const startFreq = pitch === 41 ? 130 : pitch === 45 ? 175 : 220;
      const endFreq = pitch === 41 ? 55 : pitch === 45 ? 80 : 100;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(startFreq, when);
      osc.frequency.exponentialRampToValueAtTime(endFreq, when + 0.25);

      gain.gain.setValueAtTime(velocity * 0.85, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.32);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.33);
      return createVoiceHandle([gain], [osc], when + 0.33, ctx);
    }

    case 42:
    case 46: {
      // 42: Closed Hi-hat, 46: Open Hi-hat
      const isOpen = pitch === 46;
      const decayTime = isOpen ? 0.38 : 0.055;

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, decayTime + 0.05);

      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(isOpen ? 6500 : 7800, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(velocity * 0.65, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + decayTime);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(when);
      noise.stop(when + decayTime + 0.01);
      return createVoiceHandle(
        [filter, gain],
        [noise],
        when + decayTime + 0.01,
        ctx,
      );
    }

    case 49: {
      // 49: Crash Cymbal - long sizzling noise + highpass
      const decayTime = 1.2;
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, decayTime + 0.1);

      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(5000, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(velocity * 0.7, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + decayTime);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(when);
      noise.stop(when + decayTime + 0.05);
      return createVoiceHandle(
        [filter, gain],
        [noise],
        when + decayTime + 0.05,
        ctx,
      );
    }

    case 51: {
      // 51: Ride Cymbal - metallic ping + sizzle
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(580, when);
      oscGain.gain.setValueAtTime(velocity * 0.4, when);
      oscGain.gain.exponentialRampToValueAtTime(0.001, when + 0.4);

      osc.connect(oscGain);
      oscGain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.45);

      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.6);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(8000, when);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(velocity * 0.45, when);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, when + 0.55);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(dest);
      noise.start(when);
      noise.stop(when + 0.6);
      return createVoiceHandle(
        [oscGain, filter, noiseGain],
        [osc, noise],
        when + 0.6,
        ctx,
      );
    }

    case 54:
    case 56: {
      // 54: Shaker / Tambourine, 56: Cowbell
      if (pitch === 56) {
        // Cowbell: two resonant metallic squares ~580Hz and ~840Hz
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = "square";
        osc2.type = "square";
        osc1.frequency.setValueAtTime(580, when);
        osc2.frequency.setValueAtTime(840, when);

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(750, when);
        filter.Q.setValueAtTime(4.0, when);

        gain.gain.setValueAtTime(velocity * 0.5, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.2);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        osc1.start(when);
        osc2.start(when);
        osc1.stop(when + 0.22);
        osc2.stop(when + 0.22);
        return createVoiceHandle(
          [filter, gain],
          [osc1, osc2],
          when + 0.22,
          ctx,
        );
      }
      // Shaker
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 0.08);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(6000, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(velocity * 0.5, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.07);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(when);
      noise.stop(when + 0.08);
      return createVoiceHandle([filter, gain], [noise], when + 0.08, ctx);
    }

    default: {
      // Generic percussion tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const freq = 440 * Math.pow(2, (pitch - 69) / 12);
      osc.frequency.setValueAtTime(freq, when);
      gain.gain.setValueAtTime(velocity * 0.7, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.15);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.16);
      return createVoiceHandle([gain], [osc], when + 0.16, ctx);
    }
  }
}
