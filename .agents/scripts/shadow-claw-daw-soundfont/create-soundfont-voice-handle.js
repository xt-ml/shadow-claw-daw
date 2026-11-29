/** @import { AudioContextLike, VoiceHandle } from "../types.js" */

/**
 * @typedef {VoiceHandle & { disconnect: () => void, onended: (() => void) | null }} SoundfontVoiceHandle
 */

/**
 * Create a lifecycle handle for a Web Audio SoundFont voice with node cleanup and safety timeout.
 * @param {AudioNode[]} [nodesToDisconnect=[]]
 * @param {AudioScheduledSourceNode[]} [sourcesToStop=[]]
 * @param {number} [stopTime=0]
 * @param {AudioContextLike | null} [ctx=null]
 * @returns {SoundfontVoiceHandle}
 */
export function createSoundfontVoiceHandle(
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
  const safetyTimeout = setTimeout(cleanup, delayMs);

  /** @type {SoundfontVoiceHandle} */
  const voice = {
    stop: (t = 0) => {
      clearTimeout(safetyTimeout);
      for (const src of sourcesToStop) {
        try {
          if (typeof src?.stop === "function") src.stop(t);
        } catch (_) {}
      }
      cleanup();
    },
    disconnect: () => {
      clearTimeout(safetyTimeout);
      cleanup();
    },
    onended: null,
  };
  return voice;
}
