/** @import { DawProject } from "../types.js" */
import { MAX_BPM } from "../shadow-claw-daw-schema/max-bpm.js";
import { MIN_BPM } from "../shadow-claw-daw-schema/min-bpm.js";

/**
 * Validates a DAW project object against structural and range invariants.
 *
 * @param {Partial<DawProject> | Record<string, any> | null | undefined} project
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateProject(project) {
  /** @type {string[]} */
  const errors = [];
  if (!project || typeof project !== "object") {
    return { valid: false, errors: ["Project must be a non-null object"] };
  }
  if (
    typeof project.bpm !== "number" ||
    !Number.isFinite(project.bpm) ||
    project.bpm < MIN_BPM ||
    project.bpm > MAX_BPM
  ) {
    errors.push(
      `Invalid bpm: ${project.bpm} (must be between ${MIN_BPM} and ${MAX_BPM})`,
    );
  }
  if (!Array.isArray(project.signature) || project.signature.length !== 2) {
    errors.push("Invalid signature (must be [nominator, denominator])");
  }
  if (
    typeof project.lengthBars !== "number" ||
    project.lengthBars < 1 ||
    project.lengthBars > 512
  ) {
    errors.push(
      `Invalid lengthBars: ${project.lengthBars} (must be between 1 and 512)`,
    );
  }
  if (
    typeof project.swing === "number" &&
    (project.swing < 0 || project.swing > 0.5)
  ) {
    errors.push(`Invalid swing: ${project.swing} (must be between 0 and 0.5)`);
  }
  if (
    project.loop !== undefined &&
    (typeof project.loop !== "object" || project.loop === null)
  ) {
    errors.push("Project loop must be an object");
  }
  if (project.labels !== undefined && !Array.isArray(project.labels)) {
    errors.push("Project labels must be an array");
  }
  if (!Array.isArray(project.tracks)) {
    errors.push("Project tracks must be an array");
  } else if (project.tracks.length > 64) {
    errors.push(`Too many tracks: ${project.tracks.length} (max 64)`);
  } else {
    for (const [idx, trk] of project.tracks.entries()) {
      if (!trk.id || typeof trk.id !== "string")
        errors.push(`Track[${idx}] missing id`);
      if (
        trk.kind !== "drums" &&
        trk.kind !== "synth" &&
        trk.kind !== "audio"
      ) {
        errors.push(`Track[${idx}] kind must be 'drums', 'synth', or 'audio'`);
      }
      if (!Array.isArray(trk.notes)) {
        errors.push(`Track[${idx}] notes must be an array`);
      } else if (trk.notes.length > 20000) {
        errors.push(
          `Track[${idx}] has too many notes (${trk.notes.length} > 20000)`,
        );
      }
      if (trk.audioClips !== undefined && !Array.isArray(trk.audioClips)) {
        errors.push(`Track[${idx}] audioClips must be an array`);
      }
      if (
        trk.automation !== undefined &&
        (typeof trk.automation !== "object" ||
          trk.automation === null ||
          Array.isArray(trk.automation))
      ) {
        errors.push(`Track[${idx}] automation must be an object`);
      }
      if (trk.sends !== undefined && !Array.isArray(trk.sends)) {
        errors.push(`Track[${idx}] sends must be an array`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
