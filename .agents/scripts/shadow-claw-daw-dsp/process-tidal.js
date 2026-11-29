import { TidalComputer } from "./tidal-computer.js";

/**
 * Tidal Modulation LFO, Chorus, Flanger, and Auto-Pan Processor.
 * Ported from openDAW TidalDeviceBox & device-tidal.
 *
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @param {Record<string, any>} [options={}]
 * @param {number} [_bpm=120]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processTidal(
  left,
  right,
  options = {},
  _bpm = 120,
  sampleRate = 44100,
) {
  const len = left.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);
  const depth = options.depth ?? 0.8;
  const slope = options.slope ?? 0.0;
  const symmetry = options.symmetry ?? 0.5;
  const rate = options.rate ?? 4; // Hz or rate fraction
  const offset = options.offset ?? 0; // degrees
  const channelOffset = options.channelOffset ?? 90; // degrees
  const mix = options.mix ?? 1.0;

  const computer = new TidalComputer();
  computer.set(depth, slope, symmetry);

  const freq = typeof rate === "number" ? Math.max(0.01, rate) : 2.0;
  const radOffsetL = (offset * Math.PI) / 180;
  const radOffsetR = ((offset + channelOffset) * Math.PI) / 180;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const phaseL = (t * freq + radOffsetL / (2 * Math.PI)) % 1.0;
    const phaseR = (t * freq + radOffsetR / (2 * Math.PI)) % 1.0;

    const gainL = computer.compute(phaseL >= 0 ? phaseL : phaseL + 1.0);
    const gainR = computer.compute(phaseR >= 0 ? phaseR : phaseR + 1.0);

    outLeft[i] = Math.max(-1, Math.min(1, left[i] * (1 - mix + mix * gainL)));
    outRight[i] = Math.max(-1, Math.min(1, right[i] * (1 - mix + mix * gainR)));
  }

  return { outLeft, outRight };
}
