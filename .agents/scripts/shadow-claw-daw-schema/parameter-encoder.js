import { DAWPROJECT_UNITS } from "./dawproject-units.js";

/**
 * Encodes DAW parameters into DAWproject-compatible XML descriptor objects.
 *
 * @type {Readonly<{
 *   bool: (id: string, value: unknown, name?: string) => { id: string, name: string | undefined, value: boolean, type: "boolean" },
 *   linear: (id: string, value: number, min?: number, max?: number, name?: string) => { id: string, name: string | undefined, value: number, min: number, max: number, unit: string },
 *   normalized: (id: string, value: number, min?: number, max?: number, name?: string) => { id: string, name: string | undefined, value: number, min: number, max: number, unit: string }
 * }>}
 */
export const ParameterEncoder = Object.freeze({
  bool(id, value, name) {
    return { id, name, value: Boolean(value), type: "boolean" };
  },
  linear(id, value, min = 0, max = 1, name) {
    return {
      id,
      name,
      value: Number(value),
      min,
      max,
      unit: DAWPROJECT_UNITS.LINEAR,
    };
  },
  normalized(id, value, min = 0, max = 1, name) {
    return {
      id,
      name,
      value: Number(value),
      min,
      max,
      unit: DAWPROJECT_UNITS.NORMALIZED,
    };
  },
});
