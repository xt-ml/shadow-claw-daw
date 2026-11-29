import { SMOOTH_SECONDS } from "./smooth-seconds.js";

/**
 * One-pole exponential parameter/envelope smoother.
 */
export class Smooth {
  /**
   * @param {number} [time=SMOOTH_SECONDS]
   * @param {number} [sampleRate=44100]
   */
  constructor(time = SMOOTH_SECONDS, sampleRate = 44100) {
    /** @type {number} */
    this.coeff = 1.0 - Math.exp(-1.0 / (time * sampleRate));
    /** @type {number} */
    this.val = 0.0;
  }

  /**
   * Advance smoother one sample toward `target`.
   * @param {number} target
   * @returns {number}
   */
  process(target) {
    this.val += this.coeff * (target - this.val);
    return this.val;
  }

  /**
   * Current smoothed value.
   * @returns {number}
   */
  value() {
    return this.val;
  }
}
