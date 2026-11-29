/** @import { DawTrack } from "../../types.js" */
/** @import { EngineTrack } from "../../shadow-claw-daw-engine/shadow-claw-daw-engine.js" */

/**
 * @typedef {object} TrackDeviceChainItem
 * @property {"midi-fx" | "instrument" | "audio-fx"} role
 * @property {string} type
 * @property {string} name
 * @property {Record<string, any>} params
 */

/**
 * Constructs the ordered device chain (MIDI FX -> Instrument -> Audio FX) for a track.
 *
 * @param {((DawTrack | EngineTrack) & { midiFx?: any[] }) | null | undefined} track
 * @returns {TrackDeviceChainItem[]}
 */
export function getDeviceChainForTrack(track) {
  if (!track) return [];
  /** @type {TrackDeviceChainItem[]} */
  const chain = [];

  // 1. MIDI FX
  if (Array.isArray(track.midiFx)) {
    for (const mfx of track.midiFx) {
      chain.push({
        role: "midi-fx",
        type: mfx.type,
        name: mfx.type.toUpperCase(),
        params: mfx,
      });
    }
  }

  // 2. Instrument
  const rawInst =
    track.instrument !== undefined
      ? track.instrument
      : track.kind === "drums"
        ? "drums"
        : "synth";
  const instKind = rawInst ? String(rawInst).toLowerCase() : "none";
  if (instKind !== "none") {
    /** @type {Record<string, string>} */
    const instNames = {
      808: "808 Sub Bass",
      cubed: "Cubed (TB-303 Acid)",
      pluck: "Pluck (Karplus-Strong)",
      tubular: "Tubular (DX7 6-Op FM)",
      neon: "Neon (CZ-101 PD)",
      "noise-pad": "Noise Pad (Atmospheric)",
      korpus: "Korpus (Modal Resonator)",
      nano: "Nano (Micro-Sampler)",
      psg: "PSG (Chiptune Synth)",
      soundfont: "SoundFont (GM Synth)",
      drums: "Playfield (12-Drum Kit)",
      synth: "Vaporisateur (Synth)",
      vaporisateur: "Vaporisateur (Synth)",
    };
    const instName =
      instNames[instKind] || `${instKind.toUpperCase()} (Instrument)`;

    chain.push({
      role: "instrument",
      type: instKind,
      name: instName,
      params: track.params || {},
    });
  }

  // 3. Audio FX
  if (Array.isArray(track.fx)) {
    for (const fx of track.fx) {
      chain.push({
        role: "audio-fx",
        type: fx.type,
        name: fx.type.toUpperCase(),
        params: fx,
      });
    }
  }

  return chain;
}
