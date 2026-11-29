/**
 * Global cache for preloaded sample audio buffers (decoded via ctx.decodeAudioData) keyed by MIDI pitch.
 * @type {Map<number, AudioBuffer>}
 */
export const sampleCache = new Map();
