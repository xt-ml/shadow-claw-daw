/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */
import { activeMonoVoices } from "./active-mono-voices.js";

/**
 * Register the active monophonic voice handle for `dest`.
 * @param {AudioNode | null | undefined} dest
 * @param {InstrumentVoiceHandle | null | undefined} voiceHandle
 * @returns {void}
 */
export function registerMonoVoice(dest, voiceHandle) {
  if (!dest || typeof dest !== "object" || !voiceHandle) return;
  activeMonoVoices.set(dest, voiceHandle);
}
