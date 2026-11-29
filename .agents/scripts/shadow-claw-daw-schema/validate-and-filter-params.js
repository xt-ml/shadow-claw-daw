import { FX_SCHEMAS } from "./fx-schemas.js";
import { INSTRUMENT_SCHEMAS } from "./instrument-schemas.js";

/**
 * Validates enum values, clamps numeric bounds against a parameter schema,
 * and strips unknown keys while reporting them in `ignoredParams`.
 *
 * @param {string | Record<string, Record<string, any>>} schemaOrName
 * @param {Record<string, any>} [inputParams={}]
 * @returns {{ filtered: Record<string, any>, ignoredParams: string[], [key: string]: any }}
 */
export function validateAndFilterParams(schemaOrName, inputParams = {}) {
  const schema =
    typeof schemaOrName === "string"
      ? INSTRUMENT_SCHEMAS[schemaOrName.toLowerCase()] ||
        FX_SCHEMAS[schemaOrName] ||
        FX_SCHEMAS[schemaOrName.toLowerCase()]
      : schemaOrName;

  if (!schema || typeof inputParams !== "object" || inputParams === null) {
    return {
      ...(inputParams || {}),
      filtered: inputParams || {},
      ignoredParams: [],
    };
  }

  /** @type {Record<string, any>} */
  const filtered = {};
  /** @type {string[]} */
  const ignoredParams = [];

  for (const [key, val] of Object.entries(inputParams)) {
    const spec = schema[key];
    if (!spec) {
      ignoredParams.push(key);
      continue;
    }

    if (spec.type === "enum" && Array.isArray(spec.values)) {
      if (!spec.values.includes(val)) {
        throw new Error(
          `Invalid value '${val}' for param '${key}'. Allowed values: ${spec.values.join(", ")}`,
        );
      }
    }

    if (spec.min !== undefined && typeof val === "number" && val < spec.min) {
      filtered[key] = spec.min;
      continue;
    }
    if (spec.max !== undefined && typeof val === "number" && val > spec.max) {
      filtered[key] = spec.max;
      continue;
    }

    filtered[key] = val;
  }

  return { ...filtered, filtered, ignoredParams };
}
