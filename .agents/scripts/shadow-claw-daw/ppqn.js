/**
 * @typedef {object} PpqnConstants
 * @property {number} Quarter
 * @property {number} Bar
 * @property {number} SemiQuaver
 * @property {number} ThirtySecond
 * @property {number} Sixteenth
 * @property {number} Eighth
 * @property {number} DottedEighth
 * @property {number} DottedQuarter
 * @property {number} Half
 * @property {number} DottedHalf
 * @property {number} Whole
 * @property {number} TripletSixteenth
 * @property {number} TripletEighth
 * @property {number} TripletQuarter
 */

/**
 * Standard openDAW PPQN (Pulses Per Quarter Note = 960) rhythmic duration constants.
 *
 * @type {Readonly<PpqnConstants>}
 */
export const PPQN = Object.freeze({
  Quarter: 960,
  Bar: 3840,
  SemiQuaver: 240,
  ThirtySecond: 120,
  Sixteenth: 240,
  Eighth: 480,
  DottedEighth: 720,
  DottedQuarter: 1440,
  Half: 1920,
  DottedHalf: 2880,
  Whole: 3840,
  TripletSixteenth: 160,
  TripletEighth: 320,
  TripletQuarter: 640,
});
