import { GM_INSTRUMENTS } from "./gm-instruments.js";

/**
 * Resolve an instrument name, slug, or numeric string to a clamped GM program number (0..127).
 * @param {string | number | null | undefined} nameOrNumber
 * @returns {number}
 */
export function resolveGmProgram(nameOrNumber) {
  if (typeof nameOrNumber === "number") {
    return Math.max(0, Math.min(127, Math.floor(nameOrNumber)));
  }
  if (!nameOrNumber || typeof nameOrNumber !== "string") return 0;
  const key = nameOrNumber.toLowerCase().trim().replace(/_/g, "-");
  if (GM_INSTRUMENTS[key] !== undefined) {
    return GM_INSTRUMENTS[key];
  }
  const parsed = parseInt(nameOrNumber, 10);
  return Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(127, parsed));
}
