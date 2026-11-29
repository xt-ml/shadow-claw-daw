/** @import { InstrumentVoiceHandle } from "./create-voice-handle.js" */

/**
 * Active monophonic voice handles keyed by destination AudioNode.
 * @type {WeakMap<AudioNode, InstrumentVoiceHandle>}
 */
export const activeMonoVoices = new WeakMap();
