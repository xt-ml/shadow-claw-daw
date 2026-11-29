/** @import { DawProject } from "../types.js" */
import { migrateProject } from "../shadow-claw-daw-schema/migrate-project.js";

/**
 * Migrates a project to the latest schema and serializes it as pretty-printed JSON.
 *
 * @param {DawProject | Record<string, any>} project
 * @returns {string}
 */
export function serializeProject(project) {
  const migrated = migrateProject(project);
  return JSON.stringify(migrated, null, 2);
}
