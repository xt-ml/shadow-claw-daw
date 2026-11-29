/**
 * Tidal LFO Shaper computer.
 * Ported from openDAW packages/lib/dsp/src/tidal.ts & crates/dsp/src/tidal.rs.
 */
export class TidalComputer {
  /** @type {number} */
  static SLOPE_MULT = 10.0;

  constructor() {
    /** @type {number} */
    this._depth = 1.0;
    /** @type {number} */
    this._slope = 0.0;
    /** @type {number} */
    this._symmetry = 0.5;
    /** @type {number} */
    this._pEx = 1.0;
    /** @type {number} */
    this._invS0 = 2.0;
    /** @type {number} */
    this._invS1 = 2.0;
  }

  /**
   * Configure LFO depth, slope, and symmetry parameters.
   * @param {number} depth
   * @param {number} slope
   * @param {number} symmetry
   * @returns {void}
   */
  set(depth, slope, symmetry) {
    this._depth = Math.max(0, Math.min(1, depth));
    this._slope = Math.max(-1, Math.min(1, slope)) * TidalComputer.SLOPE_MULT;
    this._symmetry = Math.max(1e-5, Math.min(1 - 1e-5, symmetry));
    this._pEx = Math.pow(2.0, Math.abs(this._slope));
    this._invS0 = 1.0 / this._symmetry;
    this._invS1 = 1.0 / (1.0 - this._symmetry);
  }

  /**
   * Evaluate the Tidal shaper transfer curve at normalized phase `input`.
   * @param {number} input
   * @returns {number}
   */
  compute(input) {
    if (this._depth === 0) return 1.0;
    const p = input - Math.floor(input);
    let x, sym, invS0, invS1;
    if (this._slope < 0.0) {
      x = 1.0 - p;
      sym = 1.0 - this._symmetry;
      invS0 = this._invS1;
      invS1 = this._invS0;
    } else {
      x = p;
      sym = this._symmetry;
      invS0 = this._invS0;
      invS1 = this._invS1;
    }
    if (x <= sym) {
      return 1.0 - Math.pow(1.0 - x * invS0, this._pEx) * this._depth;
    } else {
      return (
        Math.pow((1.0 - x) * invS1, this._pEx) * this._depth - this._depth + 1.0
      );
    }
  }
}
