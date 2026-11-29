/** @import { AdsrStageValue } from "../types.js" */
import { AdsrStage } from "./adsr-stage.js";

/**
 * Sample-accurate linear ADSR envelope generator for SoundFont voice rendering.
 */
export class Adsr {
  /**
   * @param {number} [sampleRate=44100]
   */
  constructor(sampleRate = 44100) {
    /** @type {AdsrStageValue} */
    this.stage = AdsrStage.Idle;
    /** @type {number} */
    this.value = 0.0;
    /** @type {number} */
    this.invSampleRate = 1.0 / sampleRate;
    /** @type {number} */
    this.attack = 0.005;
    /** @type {number} */
    this.decay = 0.005;
    /** @type {number} */
    this.sustain = 1.0;
    /** @type {number} */
    this.release = 0.005;
    /** @type {number} */
    this.attackInc = 0.0;
    /** @type {number} */
    this.decayDec = 0.0;
    /** @type {number} */
    this.releaseDec = 0.0;
  }

  /**
   * Configure ADSR segment parameters and recompute per-sample increments.
   * @param {number} attack
   * @param {number} decay
   * @param {number} sustain
   * @param {number} release
   * @returns {void}
   */
  set(attack, decay, sustain, release) {
    this.attack = attack;
    this.decay = decay;
    this.sustain = sustain;
    this.release = release;
    this.updateRates();
  }

  /**
   * Recompute envelope step increments for the active stage.
   * @returns {void}
   */
  updateRates() {
    const inv = this.invSampleRate;
    switch (this.stage) {
      case AdsrStage.Attack:
        this.attackInc =
          ((1.0 - this.value) * inv) / Math.max(1.0e-6, this.attack);
        break;
      case AdsrStage.Decay:
        this.decayDec =
          ((this.value - this.sustain) * inv) / Math.max(1.0e-6, this.decay);
        break;
      case AdsrStage.Release:
        this.releaseDec = (this.value * inv) / Math.max(1.0e-6, this.release);
        break;
      default:
        this.attackInc = inv / Math.max(1.0e-6, this.attack);
        this.decayDec =
          ((1.0 - this.sustain) * inv) / Math.max(1.0e-6, this.decay);
        this.releaseDec = (this.sustain * inv) / Math.max(1.0e-6, this.release);
        break;
    }
  }

  /**
   * Trigger envelope attack stage.
   * @returns {void}
   */
  gateOn() {
    this.stage = AdsrStage.Attack;
    this.updateRates();
  }

  /**
   * Transition active envelope to release stage.
   * @returns {void}
   */
  gateOff() {
    if (this.stage !== AdsrStage.Idle) {
      this.stage = AdsrStage.Release;
      this.updateRates();
    }
  }

  /**
   * Whether the envelope has returned to Idle.
   * @returns {boolean}
   */
  complete() {
    return this.stage === AdsrStage.Idle;
  }

  /**
   * Advance one sample and return the current envelope amplitude.
   * @returns {number}
   */
  next() {
    switch (this.stage) {
      case AdsrStage.Attack:
        this.value += this.attackInc;
        if (this.value >= 1.0) {
          this.value = 1.0;
          this.stage = AdsrStage.Decay;
          this.updateRates();
        }
        return this.value;
      case AdsrStage.Decay:
        this.value -= this.decayDec;
        if (this.value <= this.sustain) {
          this.value = this.sustain;
          this.stage = AdsrStage.Sustain;
        }
        return this.value;
      case AdsrStage.Sustain:
        return this.sustain;
      case AdsrStage.Release:
        this.value -= this.releaseDec;
        if (this.value <= 0.0) {
          this.value = 0.0;
          this.stage = AdsrStage.Idle;
        }
        return this.value;
      case AdsrStage.Idle:
      default:
        return 0.0;
    }
  }
}
