/**
 * Section tab descriptor for the synthesizer workbench.
 *
 * @typedef {object} SynthSectionTab
 * @property {string} id
 * @property {string} label
 */

/**
 * Returns the ordered workbench section tabs for a given instrument engine.
 *
 * @param {string} [instrument="synth"]
 * @returns {SynthSectionTab[]}
 */
export function getSynthSectionsForInstrument(instrument = "synth") {
  const inst = String(instrument || "synth").toLowerCase();
  return [
    {
      id: "osc",
      label: inst === "tubular" ? "🎛️ Macro & Pitch" : "🎛️ Oscillators & Core",
    },
    { id: "ops", label: "⚡ FM Operators 1–6" },
    { id: "filter", label: "🌊 Filter & Envelopes" },
    { id: "mod", label: "🌀 Mod, Locks & .syx" },
  ];
}
