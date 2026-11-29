/** @import { DawProject } from "../types.js" */
import { migrateProject } from "../shadow-claw-daw-schema/migrate-project.js";
import { validateProject } from "./validate-project.js";

/**
 * Parses, migrates, and validates a serialized DAW project JSON string or object.
 *
 * @param {string | Record<string, any>} input
 * @returns {DawProject & Record<string, any>}
 */
export function deserializeProject(input) {
  const parsed = typeof input === "string" ? JSON.parse(input) : input;
  const migrated = migrateProject(parsed);
  const val = validateProject(migrated);
  if (!val.valid) {
    throw new Error(`Invalid project: ${val.errors.join(", ")}`);
  }
  return migrated;
}
