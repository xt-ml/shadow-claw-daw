/** @import { Sf2Generator, SimpleSoundfontSample } from "../types.js" */
/** @import { ParsedSf2, ParsedSf2Sample } from "./parse-sf2.js" */
import { GeneratorType } from "./generator-type.js";

/**
 * @typedef {object} SimplifiedSoundfontRegion
 * @property {number} keyLo
 * @property {number} keyHi
 * @property {number} velLo
 * @property {number} velHi
 * @property {number} sampleIndex
 * @property {number} rootKey
 * @property {number} tuningSemis
 * @property {number} loopMode
 * @property {number} pan
 * @property {number} attack
 * @property {number} decay
 * @property {number} sustain
 * @property {number} release
 * @property {number} [loopStart]
 * @property {number} [loopEnd]
 */

/**
 * @typedef {object} SimplifiedSoundfont
 * @property {SimpleSoundfontSample[]} samples
 * @property {SimplifiedSoundfontRegion[][]} presets
 * @property {Array<{ name: string, bank: number, preset: number }>} presetsMeta
 * @property {Record<string, number>} programMap
 */

/** @typedef {{ generators?: Record<number, Sf2Generator> } | null | undefined} ZoneWithGenerators */

/**
 * @param {ZoneWithGenerators} zone
 * @param {number} type
 * @returns {number | undefined}
 */
const numeric = (zone, type) => zone?.generators?.[type]?.value;
/**
 * @param {ZoneWithGenerators} preset
 * @param {ZoneWithGenerators} inst
 * @param {number} type
 * @param {ZoneWithGenerators} [globalPreset=null]
 * @param {ZoneWithGenerators} [globalInst=null]
 * @returns {number | undefined}
 */
const combined = (preset, inst, type, globalPreset = null, globalInst = null) =>
  numeric(inst, type) ??
  numeric(globalInst, type) ??
  numeric(preset, type) ??
  numeric(globalPreset, type);
/**
 * @param {number | undefined} value
 * @returns {number}
 */
const timecentsToSeconds = (value) =>
  value !== undefined ? Math.pow(2.0, value / 1200.0) : 0.005;

/**
 * Flatten a parsed SF2 SoundFont structure into normalized Float32 samples and preset region maps.
 * @param {ParsedSf2} soundfont
 * @returns {SimplifiedSoundfont}
 */
export function simplifySoundfont(soundfont) {
  /** @type {SimpleSoundfontSample[]} */
  const samples = [];
  /** @type {Map<ParsedSf2Sample, number>} */
  const sampleIndexByRef = new Map();

  /**
   * @param {ParsedSf2Sample} sample
   * @returns {number}
   */
  const internSample = (sample) => {
    const existing = sampleIndexByRef.get(sample);
    if (existing !== undefined) return existing;

    const pcm = new Float32Array(sample.data.length);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = sample.data[i] / 32768.0;
    }
    const index = samples.length;
    samples.push({
      pcm,
      sampleRate: sample.header.sampleRate,
      loopStart: sample.header.startLoop,
      loopEnd: sample.header.endLoop,
    });
    sampleIndexByRef.set(sample, index);
    return index;
  };

  /** @type {Array<{ name: string, bank: number, preset: number }>} */
  const presetsMeta = [];
  /** @type {Record<string, number>} */
  const programMap = Object.create(null);

  const presets = soundfont.presets.map((preset, idx) => {
    const bank = preset.bank ?? 0;
    const program = preset.preset ?? idx;
    presetsMeta.push({
      name: preset.name || "",
      bank,
      preset: program,
    });
    const bankKey = `${bank}:${program}`;
    if (programMap[bankKey] === undefined) {
      programMap[bankKey] = idx;
    }

    /** @type {SimplifiedSoundfontRegion[]} */
    const regions = [];
    const presetZones = preset.zones || [];
    const globalPresetZone =
      presetZones.length > 1 &&
      presetZones[0]?.generators?.[41] === undefined &&
      !presetZones[0]?.instrument?.zones?.length
        ? presetZones[0]
        : null;

    for (const presetZone of presetZones) {
      if (presetZone === globalPresetZone) continue;
      const presetKey = presetZone.generators?.[GeneratorType.KeyRange]
        ?.range ??
        globalPresetZone?.generators?.[GeneratorType.KeyRange]?.range ?? {
          lo: 0,
          hi: 127,
        };
      const presetVel = presetZone.generators?.[GeneratorType.VelRange]
        ?.range ??
        globalPresetZone?.generators?.[GeneratorType.VelRange]?.range ?? {
          lo: 0,
          hi: 127,
        };

      const instZones = presetZone.instrument?.zones || [];
      const globalInstZone =
        instZones.length > 1 &&
        instZones[0]?.generators?.[GeneratorType.SampleId] === undefined &&
        !instZones[0]?.sample
          ? instZones[0]
          : null;

      for (const instZone of instZones) {
        if (instZone === globalInstZone) continue;
        const instKey = instZone.generators?.[GeneratorType.KeyRange]?.range ??
          globalInstZone?.generators?.[GeneratorType.KeyRange]?.range ?? {
            lo: 0,
            hi: 127,
          };
        const instVel = instZone.generators?.[GeneratorType.VelRange]?.range ??
          globalInstZone?.generators?.[GeneratorType.VelRange]?.range ?? {
            lo: 0,
            hi: 127,
          };

        // Intersection of preset and instrument key/vel ranges
        const keyLo = Math.max(presetKey.lo, instKey.lo);
        const keyHi = Math.min(presetKey.hi, instKey.hi);
        const velLo = Math.max(presetVel.lo, instVel.lo);
        const velHi = Math.min(presetVel.hi, instVel.hi);

        if (keyLo > keyHi || velLo > velHi) continue; // Unreachable zone

        const sample =
          instZone.sample ??
          soundfont.samples[numeric(instZone, GeneratorType.SampleId) ?? 0];
        if (!sample) continue;

        const sampleIndex = internSample(sample);
        const rootKey =
          numeric(instZone, GeneratorType.OverridingRootKey) ??
          numeric(globalInstZone, GeneratorType.OverridingRootKey) ??
          sample.header.originalPitch ??
          60;
        const sampleModes =
          combined(
            presetZone,
            instZone,
            GeneratorType.SampleModes,
            globalPresetZone,
            globalInstZone,
          ) ?? 0;
        const sustain = combined(
          presetZone,
          instZone,
          GeneratorType.SustainVolEnv,
          globalPresetZone,
          globalInstZone,
        );
        const coarseTune =
          combined(
            presetZone,
            instZone,
            GeneratorType.CoarseTune,
            globalPresetZone,
            globalInstZone,
          ) ?? 0;
        const fineTune =
          combined(
            presetZone,
            instZone,
            GeneratorType.FineTune,
            globalPresetZone,
            globalInstZone,
          ) ?? 0;
        const pitchCorrection = sample.header?.pitchCorrection ?? 0;
        const tuningSemis =
          (coarseTune * 100 + fineTune + pitchCorrection) / 100;

        regions.push({
          keyLo,
          keyHi,
          velLo,
          velHi,
          sampleIndex,
          rootKey,
          tuningSemis,
          loopMode: sampleModes === 1 || sampleModes === 3 ? 1 : 0,
          pan:
            (combined(
              presetZone,
              instZone,
              GeneratorType.Pan,
              globalPresetZone,
              globalInstZone,
            ) ?? 0) / 1000.0,
          attack: timecentsToSeconds(
            combined(
              presetZone,
              instZone,
              GeneratorType.AttackVolEnv,
              globalPresetZone,
              globalInstZone,
            ),
          ),
          decay: timecentsToSeconds(
            combined(
              presetZone,
              instZone,
              GeneratorType.DecayVolEnv,
              globalPresetZone,
              globalInstZone,
            ),
          ),
          sustain: 1.0 - (sustain ?? 0.0) / 1000.0,
          release: timecentsToSeconds(
            combined(
              presetZone,
              instZone,
              GeneratorType.ReleaseVolEnv,
              globalPresetZone,
              globalInstZone,
            ),
          ),
        });
      }
    }
    return regions;
  });

  return {
    samples,
    presets,
    presetsMeta,
    programMap,
  };
}
