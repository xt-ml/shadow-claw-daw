/** @import { DspWorkerRunner, DspWorkerRunnerOptions } from "../types.js" */
import { activeWorkerRunnerState } from "./active-worker-runner-state.js";
import { createDspWorkerRunner } from "./create-dsp-worker-runner.js";
import { disableDspWorker } from "./disable-dsp-worker.js";

/**
 * Enable shared DSP Web Worker acceleration globally.
 * @param {DspWorkerRunnerOptions} [options]
 * @returns {DspWorkerRunner}
 */
export function enableDspWorker(options = {}) {
  disableDspWorker();
  activeWorkerRunnerState.current = createDspWorkerRunner(options);
  return activeWorkerRunnerState.current;
}
