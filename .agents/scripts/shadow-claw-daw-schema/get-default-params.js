import { FX_SCHEMAS } from "./fx-schemas.js";
import { INSTRUMENT_SCHEMAS } from "./instrument-schemas.js";
import { SYNTH_PARAM_SCHEMA } from "./synth-param-schema.js";

/**
 * Builds a dictionary of default parameter values for an instrument or FX device kind.
 *
 * @param {string} kind
 * @returns {Record<string, any>}
 */
export function getDefaultParams(kind) {
  const rawKind = String(kind || "");
  const normKind = rawKind.toLowerCase();
  const schema =
    INSTRUMENT_SCHEMAS[normKind] ||
    (normKind === "synth" ? SYNTH_PARAM_SCHEMA : null) ||
    FX_SCHEMAS[rawKind] ||
    FX_SCHEMAS[normKind];
  if (schema) {
    /** @type {Record<string, any>} */
    const defaults = {};
    for (const [key, def] of Object.entries(schema)) {
      defaults[key] = def.default;
    }
    return defaults;
  }
  return {};
}
