/** @import { AdsrStageValue } from "../types.js" */

/**
 * ADSR envelope stage enumeration values.
 * @type {Readonly<{ Idle: AdsrStageValue, Attack: AdsrStageValue, Decay: AdsrStageValue, Sustain: AdsrStageValue, Release: AdsrStageValue }>}
 */
export const AdsrStage = Object.freeze({
  Idle: /** @type {AdsrStageValue} */ (0),
  Attack: /** @type {AdsrStageValue} */ (1),
  Decay: /** @type {AdsrStageValue} */ (2),
  Sustain: /** @type {AdsrStageValue} */ (3),
  Release: /** @type {AdsrStageValue} */ (4),
});
