import { activeMonoVoices } from "./active-mono-voices.js";

/**
 * Stop any previously active monophonic voice attached to `dest`.
 * @param {AudioNode | null | undefined} dest
 * @param {number} [when=0]
 * @returns {void}
 */
export function chokePreviousMonoVoice(dest, when = 0) {
  if (!dest || typeof dest !== "object") return;
  const prev = activeMonoVoices.get(dest);
  if (prev && typeof prev.stop === "function") {
    try {
      prev.stop(when);
    } catch (_) {}
  }
}
