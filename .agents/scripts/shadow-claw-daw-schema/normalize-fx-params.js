import { FX_SCHEMAS } from "./fx-schemas.js";

/**
 * Normalizes common cross-device FX parameter aliases (e.g. `drive` -> `driveDb`, `wet` <-> `mix`).
 *
 * @param {string} fxType
 * @param {Record<string, any>} [inputParams={}]
 * @returns {Record<string, any>}
 */
export function normalizeFxParams(fxType, inputParams = {}) {
  if (!inputParams || typeof inputParams !== "object") return {};
  const rawType = String(fxType || "");
  const schema = FX_SCHEMAS[rawType] || FX_SCHEMAS[rawType.toLowerCase()];
  /** @type {Record<string, any>} */
  const out = { ...inputParams };

  // Normalize common cross-device parameter aliases
  if (out.drive !== undefined && out.driveDb === undefined) {
    if (!schema || schema.driveDb !== undefined) {
      out.driveDb = Number(out.drive);
      if (schema && schema.drive === undefined) delete out.drive;
    }
  }
  if (out.wet !== undefined && out.mix === undefined) {
    if (schema && schema.mix !== undefined && schema.wet === undefined) {
      out.mix = Number(out.wet);
      delete out.wet;
    }
  }
  if (out.mix !== undefined && out.wet === undefined) {
    if (schema && schema.wet !== undefined && schema.mix === undefined) {
      out.wet = Number(out.mix);
      delete out.mix;
    }
  }
  if (out.time !== undefined) {
    if (out.timeStepsL === undefined) out.timeStepsL = Number(out.time);
    if (out.timeStepsR === undefined) out.timeStepsR = Number(out.time);
    if (schema && schema.time === undefined) delete out.time;
  }
  if (out.lowGain !== undefined && out.lowGainDb === undefined) {
    out.lowGainDb = Number(out.lowGain);
  }
  if (out.midGain !== undefined && out.midGainDb === undefined) {
    out.midGainDb = Number(out.midGain);
  }
  if (out.highGain !== undefined && out.highGainDb === undefined) {
    out.highGainDb = Number(out.highGain);
  }
  if (out.preDelay !== undefined && out.preDelayMs === undefined) {
    out.preDelayMs = Number(out.preDelay);
  }

  return out;
}
