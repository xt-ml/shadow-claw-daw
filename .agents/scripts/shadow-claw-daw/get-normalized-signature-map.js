/** @import { DawProject, TimeSignature } from "../types.js" */
import { barPulses } from "./bar-pulses.js";
import { normalizeSignature } from "./normalize-signature.js";

/**
 * @typedef {object} NormalizedSignatureEntry
 * @property {number} pulse
 * @property {TimeSignature} signature
 */

/**
 * Normalizes a project's `signatureMap` into sorted, deduplicated `{ pulse, signature }` entries starting at pulse 0.
 *
 * @param {Partial<DawProject> | null | undefined} project
 * @returns {NormalizedSignatureEntry[]}
 */
export function getNormalizedSignatureMap(project) {
  const baseSig = normalizeSignature(project?.signature || [4, 4]);
  /** @type {Array<{ pulse?: number, bar?: number, signature: TimeSignature }>} */
  const rawMap = Array.isArray(project?.signatureMap)
    ? project.signatureMap
    : [];
  if (rawMap.length === 0) {
    return [{ pulse: 0, signature: baseSig }];
  }

  /** @type {NormalizedSignatureEntry[]} */
  const entries = [];
  let runningPulse = 0;
  let runningBar = 1;
  let prevSig = baseSig;

  for (const item of rawMap) {
    if (!item || !Array.isArray(item.signature)) continue;
    const sig = normalizeSignature(item.signature);
    /** @type {number} */
    let pulse;
    if (typeof item.pulse === "number" && Number.isFinite(item.pulse)) {
      pulse = Math.max(0, Math.round(item.pulse));
    } else if (typeof item.bar === "number" && Number.isFinite(item.bar)) {
      const targetBar = Math.max(1, Math.round(item.bar));
      if (targetBar > runningBar) {
        runningPulse += (targetBar - runningBar) * barPulses(prevSig);
        runningBar = targetBar;
      }
      pulse = runningPulse;
    } else {
      continue;
    }
    entries.push({ pulse, signature: sig });
    runningPulse = pulse;
    prevSig = sig;
  }

  if (entries.length === 0) {
    return [{ pulse: 0, signature: baseSig }];
  }

  entries.sort((a, b) => a.pulse - b.pulse);

  // Deduplicate identical pulses (keep latest) and ensure pulse 0 exists
  /** @type {NormalizedSignatureEntry[]} */
  const deduped = [];
  for (const entry of entries) {
    if (
      deduped.length > 0 &&
      deduped[deduped.length - 1].pulse === entry.pulse
    ) {
      deduped[deduped.length - 1] = entry;
    } else {
      deduped.push(entry);
    }
  }
  if (deduped[0].pulse > 0) {
    deduped.unshift({ pulse: 0, signature: baseSig });
  }
  return deduped;
}
