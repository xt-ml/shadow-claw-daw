/**
 * SF2 generator IDs (spec-fixed contract, matching openDAW soundfont-simplify.ts).
 * @type {Readonly<{
 *   Pan: number,
 *   AttackVolEnv: number,
 *   DecayVolEnv: number,
 *   SustainVolEnv: number,
 *   ReleaseVolEnv: number,
 *   KeyRange: number,
 *   VelRange: number,
 *   CoarseTune: number,
 *   FineTune: number,
 *   SampleId: number,
 *   SampleModes: number,
 *   OverridingRootKey: number,
 * }>}
 */
export const GeneratorType = Object.freeze({
  Pan: 17,
  AttackVolEnv: 34,
  DecayVolEnv: 36,
  SustainVolEnv: 37,
  ReleaseVolEnv: 38,
  KeyRange: 43,
  VelRange: 44,
  CoarseTune: 51,
  FineTune: 52,
  SampleId: 53,
  SampleModes: 54,
  OverridingRootKey: 58,
});
