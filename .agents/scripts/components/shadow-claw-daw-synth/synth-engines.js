/**
 * Descriptor for a selectable synthesizer engine.
 *
 * @typedef {object} SynthEngineDescriptor
 * @property {string} id
 * @property {string} label
 */

/**
 * Ordered list of synthesizer engines available in the Synth Workbench.
 *
 * @type {readonly SynthEngineDescriptor[]}
 */
export const SYNTH_ENGINES = Object.freeze([
  { id: "synth", label: "Vaporisateur (Subtractive)" },
  { id: "tubular", label: "Tubular (DX7 6-Op FM)" },
  { id: "psg", label: "PSG (YM2149 Chiptune)" },
  { id: "cubed", label: "Cubed (TB-303 Acid)" },
  { id: "808", label: "808 Sub Bass" },
  { id: "pluck", label: "Pluck (Karplus-Strong)" },
  { id: "neon", label: "Neon (CZ-101 Phase Dist)" },
  { id: "korpus", label: "Korpus (Modal Resonator)" },
  { id: "noise-pad", label: "Noise Pad (Atmospheric)" },
  { id: "nano", label: "Nano (Micro-Sampler)" },
  { id: "soundfont", label: "SoundFont (GM Synth)" },
]);
