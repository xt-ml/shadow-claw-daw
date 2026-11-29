/** @import { DspWorkerRunner } from "../types.js" */

/**
 * Shared mutable worker runner reference for shadow-claw-daw-audio-dsp-worker.
 * @type {{ current: DspWorkerRunner | null }}
 */
export const activeWorkerRunnerState = { current: null };
