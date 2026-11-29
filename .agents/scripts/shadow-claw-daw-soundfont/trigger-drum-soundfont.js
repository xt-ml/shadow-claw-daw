/** @import { AudioContextLike, DawNote } from "../types.js" */
/** @import { SoundfontVoiceHandle } from "./create-soundfont-voice-handle.js" */
import { createSoundfontVoiceHandle } from "./create-soundfont-voice-handle.js";
import { ensureBundledSoundfontLoaded } from "./ensure-bundled-soundfont-loaded.js";
import { findPresetIndex } from "./find-preset-index.js";
import { findRegionForNote } from "./find-region-for-note.js";
import { getOrCreateAudioBuffer } from "./get-or-create-audio-buffer.js";
import { getSoundfont } from "./get-soundfont.js";

/**
 * Trigger a General MIDI drum hit from the loaded `"drums"` SoundFont.
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {Partial<DawNote>} note
 * @param {number} when
 * @param {number} [trackVolume=1]
 * @param {number} [trackPan=0]
 * @returns {SoundfontVoiceHandle | null}
 */
export function triggerDrumSoundfont(
  ctx,
  dest,
  note,
  when,
  trackVolume = 1,
  trackPan = 0,
) {
  const pitch = note.pitch ?? 36;
  const velocity = Math.max(
    0.01,
    Math.min(1.0, (note.velocity ?? 0.8) * trackVolume),
  );

  const sf = getSoundfont("drums") || ensureBundledSoundfontLoaded("drums");
  if (!sf || !sf.presets || sf.presets.length === 0) return null;

  const drumPresetIndex = findPresetIndex(sf, 0, 128);
  const region = findRegionForNote(
    sf,
    drumPresetIndex,
    pitch,
    Math.round(velocity * 127),
  );
  if (!region) return null;

  const sample = sf.samples[region.sampleIndex];
  if (!sample) return null;

  const audioBuf = getOrCreateAudioBuffer(ctx, sample);
  if (!audioBuf) return null;

  const src = ctx.createBufferSource();
  src.buffer = audioBuf;

  // Drum/percussion samples in GM kits are fixed-pitch per key and play at 1:1 speed.
  // AudioBuffer.sampleRate already tells Web Audio the sample rate, so playbackRate stays 1.0.
  const pitchRatio = 1.0;
  src.playbackRate.setValueAtTime(pitchRatio, when);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(velocity, when);

  /** @type {StereoPannerNode | null} */
  let panNode = null;
  const effectivePan = Math.max(-1, Math.min(1, (region.pan || 0) + trackPan));
  if (typeof ctx.createStereoPanner === "function" && effectivePan !== 0) {
    panNode = ctx.createStereoPanner();
    panNode.pan.setValueAtTime(effectivePan, when);
  }

  if (panNode) {
    src.connect(gain);
    gain.connect(panNode);
    panNode.connect(dest);
  } else {
    src.connect(gain);
    gain.connect(dest);
  }

  src.start(when);
  const duration =
    sample.pcm.length / (sample.sampleRate || 44100) / pitchRatio;
  const stopTime = when + Math.min(duration, 3.0);
  try {
    src.stop(stopTime);
  } catch (_) {}

  /** @type {AudioNode[]} */
  const nodesToDisconnect = panNode ? [gain, panNode] : [gain];
  return createSoundfontVoiceHandle(nodesToDisconnect, [src], stopTime, ctx);
}
