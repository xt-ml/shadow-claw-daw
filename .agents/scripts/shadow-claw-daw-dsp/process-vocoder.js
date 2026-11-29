/**
 * 16-Band Channel Vocoder DSP.
 * Ported from openDAW crates/dsp/src/vocoder.rs.
 *
 * @param {Float32Array} carrierL
 * @param {Float32Array} carrierR
 * @param {Float32Array|null} modL
 * @param {Float32Array|null} modR
 * @param {Record<string, any>} [options={}]
 * @param {number} [sampleRate=44100]
 * @returns {{ outLeft: Float32Array, outRight: Float32Array }}
 */
export function processVocoder(
  carrierL,
  carrierR,
  modL = null,
  modR = null,
  options = {},
  sampleRate = 44100,
) {
  const len = carrierL.length;
  const outLeft = new Float32Array(len);
  const outRight = new Float32Array(len);

  const numBands = options.bands || 16;
  const releaseSec = options.release || 0.04;
  const releaseCoeff = Math.exp(-1.0 / (releaseSec * sampleRate));

  // 16 logarithmically spaced band center frequencies (100 Hz to 8000 Hz)
  const bandFreqs = [];
  const minF = 100;
  const maxF = 8000;
  for (let b = 0; b < numBands; b++) {
    bandFreqs.push(minF * Math.pow(maxF / minF, b / (numBands - 1)));
  }

  // Pre-generate noise if no modulator supplied
  const effectiveModL = modL || new Float32Array(len);
  const effectiveModR = modR || new Float32Array(len);
  if (!modL) {
    for (let i = 0; i < len; i++) {
      effectiveModL[i] = (Math.random() * 2 - 1) * 0.5;
      effectiveModR[i] = (Math.random() * 2 - 1) * 0.5;
    }
  }

  // Biquad bandpass filter helper
  function makeBandpass(freq, q = 4.0) {
    const w0 = (2 * Math.PI * freq) / sampleRate;
    const alpha = Math.sin(w0) / (2 * q);
    const b0 = alpha;
    const b1 = 0;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w0);
    const a2 = 1 - alpha;
    return {
      b0: b0 / a0,
      b1: b1 / a0,
      b2: b2 / a0,
      a1: a1 / a0,
      a2: a2 / a0,
      x1: 0,
      x2: 0,
      y1: 0,
      y2: 0,
      process(sample) {
        const y =
          this.b0 * sample +
          this.b1 * this.x1 +
          this.b2 * this.x2 -
          this.a1 * this.y1 -
          this.a2 * this.y2;
        this.x2 = this.x1;
        this.x1 = sample;
        this.y2 = this.y1;
        this.y1 = y;
        return y;
      },
    };
  }

  for (let b = 0; b < numBands; b++) {
    const freq = bandFreqs[b];
    const carrierFilterL = makeBandpass(freq);
    const carrierFilterR = makeBandpass(freq);
    const modFilterL = makeBandpass(freq);
    const modFilterR = makeBandpass(freq);

    let envL = 0;
    let envR = 0;

    for (let i = 0; i < len; i++) {
      const cL = carrierFilterL.process(carrierL[i]);
      const cR = carrierFilterR.process(carrierR[i]);

      const mL = Math.abs(modFilterL.process(effectiveModL[i]));
      const mR = Math.abs(modFilterR.process(effectiveModR[i]));

      envL = Math.max(mL, envL * releaseCoeff);
      envR = Math.max(mR, envR * releaseCoeff);

      outLeft[i] += cL * envL * 2.0;
      outRight[i] += cR * envR * 2.0;
    }
  }

  for (let i = 0; i < len; i++) {
    outLeft[i] = Math.max(-1, Math.min(1, outLeft[i]));
    outRight[i] = Math.max(-1, Math.min(1, outRight[i]));
  }

  return { outLeft, outRight };
}
