/** @import { Sf2Generator } from "../types.js" */
import { GeneratorType } from "./generator-type.js";

/**
 * @typedef {object} ParsedSf2SampleHeader
 * @property {string} name
 * @property {number} sampleRate
 * @property {number} startLoop
 * @property {number} endLoop
 * @property {number} originalPitch
 * @property {number} pitchCorrection
 */

/**
 * @typedef {object} ParsedSf2Sample
 * @property {Int16Array} data
 * @property {ParsedSf2SampleHeader} header
 */

/**
 * @typedef {object} ParsedSf2InstrumentZone
 * @property {Record<number, Sf2Generator>} generators
 * @property {ParsedSf2Sample} [sample]
 */

/**
 * @typedef {object} ParsedSf2Instrument
 * @property {string} [name]
 * @property {ParsedSf2InstrumentZone[]} zones
 */

/**
 * @typedef {object} ParsedSf2PresetZone
 * @property {Record<number, Sf2Generator>} generators
 * @property {ParsedSf2Instrument} instrument
 */

/**
 * @typedef {object} ParsedSf2Preset
 * @property {string} name
 * @property {number} preset
 * @property {number} bank
 * @property {ParsedSf2PresetZone[]} zones
 */

/**
 * @typedef {object} ParsedSf2
 * @property {ParsedSf2Sample[]} samples
 * @property {ParsedSf2Preset[]} presets
 */

/**
 * @param {DataView} view
 * @param {number} offset
 * @returns {string}
 */
function readFourCC(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}
/**
 * @param {DataView} view
 * @param {number} offset
 * @param {number} maxLength
 * @returns {string}
 */
function readNullTerminatedString(view, offset, maxLength) {
  let str = "";
  for (let i = 0; i < maxLength; i++) {
    const c = view.getUint8(offset + i);
    if (c === 0) break;
    str += String.fromCharCode(c);
  }
  return str.trim();
}
/**
 * Parses an ArrayBuffer containing an SF2 file into the standard SoundFont2 hierarchy.
 * @param {ArrayBuffer} arrayBuffer
 * @returns {ParsedSf2}
 */
export function parseSf2(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 12) {
    throw new Error("Invalid SF2 file: file too small");
  }

  const riff = readFourCC(view, 0);
  const form = readFourCC(view, 8);
  if (riff !== "RIFF" || form !== "sfbk") {
    throw new Error(
      `Invalid SF2 file: expected RIFF sfbk, found ${riff} ${form}`,
    );
  }

  let pos = 12;
  /** @type {Int16Array | null} */
  let smplInt16 = null;
  /** @type {Record<string, { offset: number, size: number }>} */
  const pdtaChunks = {};

  while (pos + 8 <= view.byteLength) {
    const chunkId = readFourCC(view, pos);
    const chunkSize = view.getUint32(pos + 4, true);
    const chunkDataStart = pos + 8;
    const chunkEnd = chunkDataStart + chunkSize;

    if (chunkId === "LIST") {
      const listType = readFourCC(view, chunkDataStart);
      let subPos = chunkDataStart + 4;

      if (listType === "sdta") {
        while (subPos + 8 <= chunkEnd) {
          const subId = readFourCC(view, subPos);
          const subSize = view.getUint32(subPos + 4, true);
          if (subId === "smpl") {
            const smplByteOffset = subPos + 8;
            smplInt16 = new Int16Array(
              arrayBuffer,
              smplByteOffset,
              Math.floor(subSize / 2),
            );
          }
          subPos += 8 + subSize + (subSize % 2);
        }
      } else if (listType === "pdta") {
        while (subPos + 8 <= chunkEnd) {
          const subId = readFourCC(view, subPos);
          const subSize = view.getUint32(subPos + 4, true);
          pdtaChunks[subId] = {
            offset: subPos + 8,
            size: subSize,
          };
          subPos += 8 + subSize + (subSize % 2);
        }
      }
    }

    pos += 8 + chunkSize + (chunkSize % 2);
  }

  if (!smplInt16) {
    throw new Error("Invalid SF2: missing 'smpl' sample data in sdta chunk");
  }
  if (
    !pdtaChunks.phdr ||
    !pdtaChunks.pbag ||
    !pdtaChunks.pgen ||
    !pdtaChunks.inst ||
    !pdtaChunks.ibag ||
    !pdtaChunks.igen ||
    !pdtaChunks.shdr
  ) {
    throw new Error("Invalid SF2: missing required pdta subchunks");
  }

  // 1. Parse Sample Headers (shdr) - 46 bytes each
  const shdrChunk = pdtaChunks.shdr;
  const sampleCount = Math.floor(shdrChunk.size / 46) - 1; // last record is EOS
  /** @type {ParsedSf2Sample[]} */
  const rawSamples = [];

  for (let i = 0; i < sampleCount; i++) {
    const b = shdrChunk.offset + i * 46;
    const sampleName = readNullTerminatedString(view, b, 20);
    const start = view.getUint32(b + 20, true);
    const end = view.getUint32(b + 24, true);
    const startLoop = view.getUint32(b + 28, true);
    const endLoop = view.getUint32(b + 32, true);
    const sampleRate = view.getUint32(b + 36, true);
    const originalPitch = view.getUint8(b + 40);
    const pitchCorrection = view.getInt8(b + 41);

    const safeStart = Math.min(start, smplInt16.length);
    const safeEnd = Math.min(Math.max(safeStart, end), smplInt16.length);
    const samplePcm = smplInt16.subarray(safeStart, safeEnd);

    rawSamples.push({
      data: samplePcm,
      header: {
        name: sampleName,
        sampleRate,
        startLoop: Math.max(0, startLoop - start),
        endLoop: Math.max(0, endLoop - start),
        originalPitch,
        pitchCorrection,
      },
    });
  }

  // Helper for parsing generators
  /**
   * @param {{ offset: number, size: number }} genChunk
   * @param {number} startIndex
   * @param {number} count
   * @returns {Record<number, Sf2Generator>}
   */
  function parseGenerators(genChunk, startIndex, count) {
    /** @type {Record<number, Sf2Generator>} */
    const gens = {};
    for (let i = 0; i < count; i++) {
      const b = genChunk.offset + (startIndex + i) * 4;
      const genOper = view.getUint16(b, true);
      const rawVal = view.getUint16(b + 2, true);

      if (
        genOper === GeneratorType.KeyRange ||
        genOper === GeneratorType.VelRange
      ) {
        gens[genOper] = {
          range: {
            lo: rawVal & 0xff,
            hi: (rawVal >> 8) & 0xff,
          },
        };
      } else {
        const signedVal = view.getInt16(b + 2, true);
        gens[genOper] = { value: signedVal };
      }
    }
    return gens;
  }

  // 2. Parse Instruments (inst, ibag, igen)
  const instChunk = pdtaChunks.inst;
  const ibagChunk = pdtaChunks.ibag;
  const igenChunk = pdtaChunks.igen;
  const instCount = Math.floor(instChunk.size / 22) - 1; // last is EOI
  const ibagTotal = Math.floor(ibagChunk.size / 4);
  const igenTotal = Math.floor(igenChunk.size / 4);

  /** @type {ParsedSf2Instrument[]} */
  const parsedInstruments = [];
  for (let i = 0; i < instCount; i++) {
    const b = instChunk.offset + i * 22;
    const nextB = instChunk.offset + (i + 1) * 22;
    const name = readNullTerminatedString(view, b, 20);
    const bagStart = view.getUint16(b + 20, true);
    const bagEnd = view.getUint16(nextB + 20, true);

    /** @type {ParsedSf2InstrumentZone[]} */
    const zones = [];
    for (
      let bagIdx = bagStart;
      bagIdx < bagEnd && bagIdx < ibagTotal;
      bagIdx++
    ) {
      const bagOffset = ibagChunk.offset + bagIdx * 4;
      const nextBagOffset = ibagChunk.offset + (bagIdx + 1) * 4;
      const genStart = view.getUint16(bagOffset, true);
      const genEnd =
        bagIdx + 1 < ibagTotal
          ? view.getUint16(nextBagOffset, true)
          : igenTotal;
      const genCount = Math.max(0, genEnd - genStart);

      const generators = parseGenerators(igenChunk, genStart, genCount);
      const sampleId = generators[GeneratorType.SampleId]?.value;
      const sample = sampleId !== undefined ? rawSamples[sampleId] : undefined;

      zones.push({
        generators,
        sample,
      });
    }

    parsedInstruments.push({
      name,
      zones,
    });
  }

  // 3. Parse Presets (phdr, pbag, pgen)
  const phdrChunk = pdtaChunks.phdr;
  const pbagChunk = pdtaChunks.pbag;
  const pgenChunk = pdtaChunks.pgen;
  const presetCount = Math.floor(phdrChunk.size / 38) - 1; // last is EOP
  const pbagTotal = Math.floor(pbagChunk.size / 4);
  const pgenTotal = Math.floor(pgenChunk.size / 4);

  /** @type {ParsedSf2Preset[]} */
  const parsedPresets = [];
  for (let i = 0; i < presetCount; i++) {
    const b = phdrChunk.offset + i * 38;
    const nextB = phdrChunk.offset + (i + 1) * 38;
    const name = readNullTerminatedString(view, b, 20);
    const preset = view.getUint16(b + 20, true);
    const bank = view.getUint16(b + 22, true);
    const bagStart = view.getUint16(b + 24, true);
    const bagEnd = view.getUint16(nextB + 24, true);

    /** @type {ParsedSf2PresetZone[]} */
    const zones = [];
    for (
      let bagIdx = bagStart;
      bagIdx < bagEnd && bagIdx < pbagTotal;
      bagIdx++
    ) {
      const bagOffset = pbagChunk.offset + bagIdx * 4;
      const nextBagOffset = pbagChunk.offset + (bagIdx + 1) * 4;
      const genStart = view.getUint16(bagOffset, true);
      const genEnd =
        bagIdx + 1 < pbagTotal
          ? view.getUint16(nextBagOffset, true)
          : pgenTotal;
      const genCount = Math.max(0, genEnd - genStart);

      const generators = parseGenerators(pgenChunk, genStart, genCount);
      // sfGenOper 41 is 'instrument'
      const instrumentIndex = generators[41]?.value;
      const instrument =
        instrumentIndex !== undefined
          ? parsedInstruments[instrumentIndex]
          : { zones: [] };

      zones.push({
        generators,
        instrument,
      });
    }

    parsedPresets.push({
      name,
      preset,
      bank,
      zones,
    });
  }

  return {
    samples: rawSamples,
    presets: parsedPresets,
  };
}
