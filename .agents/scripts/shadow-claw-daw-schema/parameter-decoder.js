import { DAWPROJECT_UNITS } from "./dawproject-units.js";

/**
 * Decodes serialized DAWproject XML parameter objects back to numeric values.
 *
 * @type {Readonly<{
 *   readValue: (schema: { unit?: string, value: number, min?: number, max?: number } | null | undefined) => number
 * }>}
 */
export const ParameterDecoder = Object.freeze({
  readValue(schema) {
    if (!schema) return 0;
    if (schema.unit === DAWPROJECT_UNITS.LINEAR) {
      return schema.value;
    }
    if (schema.unit === DAWPROJECT_UNITS.NORMALIZED) {
      const min = schema.min ?? 0;
      const max = schema.max ?? 1;
      return schema.value * (max - min) + min;
    }
    return schema.value ?? 0;
  },
});
