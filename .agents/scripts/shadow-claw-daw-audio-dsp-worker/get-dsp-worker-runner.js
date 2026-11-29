/** @import { DspWorkerRunner } from "../types.js" */
import { activeWorkerRunnerState } from "./active-worker-runner-state.js";

/**
 * Return the active shared DSP worker runner or null.
 * @returns {DspWorkerRunner | null}
 */
export function getDspWorkerRunner() {
  return activeWorkerRunnerState.current;
}
