/** @import { SimpleSoundfontSample } from "../types.js" */
/** @import { SimplifiedSoundfontRegion } from "./simplify-soundfont.js" */
import { Adsr } from "./adsr.js";
import { SMOOTH_SECONDS } from "./smooth-seconds.js";
import { Smooth } from "./smooth.js";

/** @type {number} */
const SILENCE_THRESHOLD = 1.0e-4;

/**
 * Sample-accurate SoundFont2 voice renderer with linear interpolation, looping, and ADSR.
 */
export class SoundfontVoice {
  constructor() {
    /** @type {boolean} */
    this.active = false;
    /** @type {number} */
    this.id = 0;
    /** @type {number} */
    this.sampleIndex = 0;
    /** @type {number} */
    this.loopStart = 0;
    /** @type {number} */
    this.loopEnd = 0;
    /** @type {boolean} */
    this.looping = false;
    /** @type {number} */
    this.position = 0.0;
    /** @type {number} */
    this.playbackRate = 1.0;
    /** @type {number} */
    this.gain = 1.0;
    /** @type {number} */
    this.panLeft = 0.7071;
    /** @type {number} */
    this.panRight = 0.7071;
    /** @type {Adsr} */
    this.adsr = new Adsr(44100);
    /** @type {Smooth} */
    this.smooth = new Smooth(SMOOTH_SECONDS, 44100);
  }

  /**
   * Whether the voice is currently active.
   * @returns {boolean}
   */
  isActive() {
    return this.active;
  }

  /**
   * Initialize and trigger the voice for a MIDI note.
   * @param {number} id
   * @param {number} pitch
   * @param {number} cent
   * @param {number} velocity
   * @param {SimplifiedSoundfontRegion} region
   * @param {SimpleSoundfontSample} sample
   * @param {number} [sampleRate=44100]
   * @returns {void}
   */
  start(
    id,
    pitch,
    cent = 0,
    velocity = 0.8,
    region,
    sample,
    sampleRate = 44100,
  ) {
    this.active = true;
    this.id = id;
    this.sampleIndex = region.sampleIndex;
    this.loopStart = sample.loopStart;
    this.loopEnd = sample.loopEnd;
    this.looping = region.loopMode !== 0;
    this.position = 0.0;

    const semis = pitch + cent / 100.0 - region.rootKey;
    const pitchRatio = Math.pow(2.0, semis / 12.0);
    this.playbackRate = pitchRatio * (sample.sampleRate / sampleRate);
    this.gain = Math.max(0.0, velocity);

    const panAngle = (region.pan + 1.0) * (Math.PI / 4.0);
    this.panLeft = Math.cos(panAngle);
    this.panRight = Math.sin(panAngle);

    this.adsr = new Adsr(sampleRate);
    this.adsr.set(region.attack, region.decay, region.sustain, region.release);
    this.adsr.gateOn();
    this.smooth = new Smooth(SMOOTH_SECONDS, sampleRate);
  }

  /**
   * Enter ADSR release stage.
   * @returns {void}
   */
  release() {
    this.adsr.gateOff();
  }

  /**
   * Immediately deactivate the voice.
   * @returns {void}
   */
  forceStop() {
    this.active = false;
  }

  /**
   * Render a block of audio into `outLeft` and `outRight`, returning true when finished.
   * @param {Float32Array} outLeft
   * @param {Float32Array} outRight
   * @param {Float32Array} pcm
   * @returns {boolean}
   */
  process(outLeft, outRight, pcm) {
    const frameCount = pcm.length;
    if (frameCount === 0) return true;

    const last = frameCount - 1;
    const loopStart = this.loopStart;
    const loopEnd = this.loopEnd;
    const blockSize = outLeft.length;

    for (let i = 0; i < blockSize; i++) {
      const intPos = Math.floor(this.position);
      let sampleVal;
      if (intPos >= last) {
        sampleVal = pcm[last];
      } else {
        const frac = this.position - intPos;
        sampleVal = pcm[intPos] * (1.0 - frac) + pcm[intPos + 1] * frac;
      }

      const env = this.adsr.next();
      const amp = sampleVal * this.gain * this.smooth.process(env);
      outLeft[i] += amp * this.panLeft;
      outRight[i] += amp * this.panRight;

      this.position += this.playbackRate;

      if (this.looping) {
        if (this.position >= loopEnd && loopEnd > loopStart) {
          this.position = loopStart + (this.position - loopEnd);
        }
      } else if (this.position >= last) {
        this.active = false;
        return true;
      }
    }

    if (this.adsr.complete() && this.smooth.value() < SILENCE_THRESHOLD) {
      this.active = false;
      return true;
    }

    return false;
  }
}
