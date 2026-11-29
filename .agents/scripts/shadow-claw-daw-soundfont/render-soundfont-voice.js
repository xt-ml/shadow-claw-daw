/** @import { SimpleSoundfontSample } from "../types.js" */
/** @import { SimplifiedSoundfontRegion } from "./simplify-soundfont.js" */
import { SoundfontVoice } from "./soundfont-voice.js";

/**
 * Render a single SoundFont voice offline to stereo Float32Array buffers.
 * @param {SimplifiedSoundfontRegion} region
 * @param {SimpleSoundfontSample} sample
 * @param {number} pitch
 * @param {number} velocity
 * @param {number} durationSec
 * @param {number} [sampleRate=44100]
 * @returns {{ left: Float32Array, right: Float32Array }}
 */
export function renderSoundfontVoice(
  region,
  sample,
  pitch,
  velocity,
  durationSec,
  sampleRate = 44100,
) {
  const totalFrames = Math.ceil(
    Math.max(0.05, durationSec + region.release + 0.05) * sampleRate,
  );
  const outLeft = new Float32Array(totalFrames);
  const outRight = new Float32Array(totalFrames);

  const voice = new SoundfontVoice();
  voice.start(1, pitch, 0, velocity, region, sample, sampleRate);

  const noteFrames = Math.floor(durationSec * sampleRate);
  const blockSize = 128;
  let cursor = 0;

  while (cursor < totalFrames) {
    const chunk = Math.min(blockSize, totalFrames - cursor);
    if (cursor >= noteFrames) {
      voice.release();
    }
    const blockL = outLeft.subarray(cursor, cursor + chunk);
    const blockR = outRight.subarray(cursor, cursor + chunk);
    const finished = voice.process(blockL, blockR, sample.pcm);
    cursor += chunk;
    if (finished) break;
  }

  return { left: outLeft, right: outRight };
}
