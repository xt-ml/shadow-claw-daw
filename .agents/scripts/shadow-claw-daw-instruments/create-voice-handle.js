/** @import { AudioContextLike, VoiceHandle } from "../types.js" */

/**
 * @typedef {Omit<VoiceHandle, "stop" | "release" | "setPitchBend"> & {
 *   stop: (t?: number) => void,
 *   _rescheduleCleanup: (nextDelayMs: number) => void,
 *   release: (t?: number) => void,
 *   setPitchBend: (semitones?: number, now?: number) => void,
 *   updateParams?: (nextParams?: Record<string, any>, now?: number) => void,
 *   disconnect: () => void,
 *   onended: (() => void) | null,
 * }} InstrumentVoiceHandle
 */

/**
 * Create a lifecycle handle for an active instrument voice with node cleanup and safety timeout.
 * @param {AudioNode[]} [nodesToDisconnect=[]]
 * @param {AudioScheduledSourceNode[]} [sourcesToStop=[]]
 * @param {number} [stopTime=0]
 * @param {AudioContextLike | null} [ctx=null]
 * @returns {InstrumentVoiceHandle}
 */
export function createVoiceHandle(
  nodesToDisconnect = [],
  sourcesToStop = [],
  stopTime = 0,
  ctx = null,
) {
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    for (const node of nodesToDisconnect) {
      try {
        if (typeof node?.disconnect === "function") node.disconnect();
      } catch (_) {}
    }
    if (typeof voice.onended === "function") {
      voice.onended();
    }
  };

  const primarySource = sourcesToStop[0];
  if (primarySource) {
    primarySource.onended = cleanup;
  }
  const delayMs = Math.max(
    50,
    Math.round((stopTime - (ctx?.currentTime || 0)) * 1000 + 100),
  );
  let safetyTimeout = setTimeout(cleanup, delayMs);
  if (typeof safetyTimeout?.unref === "function") safetyTimeout.unref();

  /** @type {InstrumentVoiceHandle} */
  const voice = {
    _rescheduleCleanup: (nextDelayMs) => {
      clearTimeout(safetyTimeout);
      safetyTimeout = setTimeout(cleanup, Math.max(20, nextDelayMs));
      if (typeof safetyTimeout?.unref === "function") safetyTimeout.unref();
    },
    stop: (t = 0) => {
      clearTimeout(safetyTimeout);
      for (const src of sourcesToStop) {
        try {
          if (typeof src?.stop === "function") src.stop(t);
        } catch (_) {}
      }
      cleanup();
    },
    release: (t = 0) => {
      voice.stop(t);
    },
    setPitchBend: () => {},
    disconnect: () => {
      clearTimeout(safetyTimeout);
      cleanup();
    },
    onended: null,
  };
  return voice;
}
