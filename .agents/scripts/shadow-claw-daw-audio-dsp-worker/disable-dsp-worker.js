import { activeWorkerRunnerState } from "./active-worker-runner-state.js";

/**
 * Disable and terminate shared DSP Web Worker, restoring synchronous JS fallback.
 * @returns {void}
 */
export function disableDspWorker() {
  if (activeWorkerRunnerState.current) {
    activeWorkerRunnerState.current.terminate();
    activeWorkerRunnerState.current = null;
  }
}
