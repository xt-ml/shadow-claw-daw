/** @import { DspProcessResult, DspWorkerRunner, DspWorkerRunnerOptions } from "../types.js" */
import { processAudioChannels } from "../shadow-claw-daw-audio-dsp/process-audio-channels.js";

/**
 * Create an optional Web Worker runner for off-main-thread DSP execution.
 * Automatically falls back to pure-JS `processAudioChannels` on worker error or timeout.
 *
 * @param {DspWorkerRunnerOptions} [options]
 * @returns {DspWorkerRunner}
 */
export function createDspWorkerRunner(options = {}) {
  const timeoutMs = Math.max(100, Number(options.timeoutMs ?? 15000));
  /** @type {Worker | null} */
  let worker = null;
  let terminated = false;
  let nextId = 1;
  /**
   * @type {Map<number, {
   *   resolve: (value: DspProcessResult) => void,
   *   reject: (reason?: unknown) => void,
   *   timer: ReturnType<typeof setTimeout>,
   *   channels: Float32Array[],
   *   effect: string,
   *   params: Record<string, any>,
   *   sampleRate: number,
   * }>}
   */
  const pending = new Map();

  try {
    if (typeof options.workerFactory === "function") {
      worker = options.workerFactory();
    } else if (typeof Worker !== "undefined") {
      const url = options.workerUrl || import.meta.url;
      worker = new Worker(url, { type: "module" });
    }
  } catch (_) {
    worker = null;
  }

  if (worker) {
    worker.onmessage = (event) => {
      const msg = event?.data;
      if (!msg || msg.id === undefined) return;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.ok) {
        const channels = Array.isArray(msg.channels)
          ? msg.channels.map((/** @type {any} */ ch) =>
              ch instanceof Float32Array ? ch : new Float32Array(ch || 0),
            )
          : [];
        entry.resolve({ channels, meta: msg.meta || {} });
      } else {
        try {
          entry.resolve(
            processAudioChannels(
              entry.channels,
              entry.effect,
              entry.params,
              entry.sampleRate,
            ),
          );
        } catch (err) {
          entry.reject(err);
        }
      }
    };
    worker.onerror = () => {
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        clearTimeout(entry.timer);
        try {
          entry.resolve(
            processAudioChannels(
              entry.channels,
              entry.effect,
              entry.params,
              entry.sampleRate,
            ),
          );
        } catch (err) {
          entry.reject(err);
        }
      }
    };
  }

  return {
    isActive() {
      return Boolean(worker && !terminated);
    },
    async process(channels, effect, params = {}, sampleRate = 44100) {
      if (!worker || terminated) {
        return processAudioChannels(channels, effect, params, sampleRate);
      }
      const activeWorker = worker;
      return await new Promise((resolve, reject) => {
        const id = nextId++;
        const copied = channels.map((ch) =>
          ch instanceof Float32Array
            ? new Float32Array(ch)
            : new Float32Array(ch || 0),
        );
        const timer = setTimeout(() => {
          pending.delete(id);
          try {
            resolve(processAudioChannels(channels, effect, params, sampleRate));
          } catch (err) {
            reject(err);
          }
        }, timeoutMs);

        pending.set(id, {
          resolve,
          reject,
          timer,
          channels,
          effect,
          params,
          sampleRate,
        });

        try {
          const transferables = copied.map((c) => c.buffer);
          activeWorker.postMessage(
            { id, channels: copied, effect, params, sampleRate },
            transferables,
          );
        } catch (_) {
          pending.delete(id);
          clearTimeout(timer);
          try {
            resolve(processAudioChannels(channels, effect, params, sampleRate));
          } catch (err) {
            reject(err);
          }
        }
      });
    },
    terminate() {
      terminated = true;
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        clearTimeout(entry.timer);
      }
      if (worker && typeof worker.terminate === "function") {
        try {
          worker.terminate();
        } catch (_) {}
      }
      worker = null;
    },
  };
}
// Self-hosted Web Worker execution entrypoint
if (
  typeof self !== "undefined" &&
  typeof WorkerGlobalScope !== "undefined" &&
  self instanceof WorkerGlobalScope
) {
  self.addEventListener("message", (event) => {
    const msg = event?.data;
    if (!msg || msg.id === undefined) return;
    try {
      const result = processAudioChannels(
        msg.channels,
        msg.effect,
        msg.params || {},
        msg.sampleRate || 44100,
      );
      const transferables = result.channels.map((c) => c.buffer);
      /** @type {any} */ (self).postMessage(
        { id: msg.id, ok: true, channels: result.channels, meta: result.meta },
        transferables,
      );
    } catch (err) {
      /** @type {any} */ (self).postMessage({
        id: msg.id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
}
