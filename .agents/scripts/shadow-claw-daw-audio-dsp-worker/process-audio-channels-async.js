/** @import { DspProcessResult } from "../types.js" */
import { activeWorkerRunnerState } from "./active-worker-runner-state.js";
import { processAudioChannels } from "../shadow-claw-daw-audio-dsp/process-audio-channels.js";

/**
 * Execute offline channel DSP asynchronously via active Web Worker if enabled,
 * otherwise executes zero-config pure-JS `processAudioChannels`.
 *
 * @param {Float32Array[]} channels
 * @param {string} effect
 * @param {Record<string, any>} [params]
 * @param {number} [sampleRate=44100]
 * @returns {Promise<DspProcessResult>}
 */
export async function processAudioChannelsAsync(
  channels,
  effect,
  params = {},
  sampleRate = 44100,
) {
  if (
    activeWorkerRunnerState.current &&
    activeWorkerRunnerState.current.isActive()
  ) {
    return await activeWorkerRunnerState.current.process(
      channels,
      effect,
      params,
      sampleRate,
    );
  }
  return processAudioChannels(channels, effect, params, sampleRate);
}
