/** @import { WorkspaceFileReadResult } from "shadow-claw/utils/workspace-fs" */
import {
  DEFAULT_GROUP_ID,
  readWorkspaceFile as readSharedWorkspaceFile,
} from "shadow-claw/utils/workspace-fs";
import { classifyFile } from "./classify-file.js";

/**
 * Reads a file and its classification metadata from a conversation's OPFS workspace.
 *
 * @param {string | undefined} groupId
 * @param {string} filename
 * @returns {Promise<WorkspaceFileReadResult>}
 */
export async function readConversationFile(
  groupId = DEFAULT_GROUP_ID,
  filename,
) {
  return await readSharedWorkspaceFile(groupId, filename, {
    classify: classifyFile,
  });
}
