import { VALID_FADE_TYPES } from "./valid-fade-types.js";

/**
 * Normalizes a clip fade curve name to one of {@link VALID_FADE_TYPES}, defaulting to `"linear"`.
 *
 * @param {string | null | undefined} type
 * @returns {string}
 */
export function normalizeFadeType(type) {
  const t = String(type || "linear").toLowerCase();
  return VALID_FADE_TYPES.includes(t) ? t : "linear";
}
