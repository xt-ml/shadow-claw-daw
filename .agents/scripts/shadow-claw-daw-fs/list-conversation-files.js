/** @import { WorkspaceFileEntry } from "shadow-claw/utils/workspace-fs" */
import {
  DEFAULT_GROUP_ID,
  listWorkspaceFiles as listSharedWorkspaceFiles,
} from "shadow-claw/utils/workspace-fs";
import { classifyFile } from "./classify-file.js";

/**
 * Lists all files stored in a conversation's OPFS workspace with DAW classification metadata.
 *
 * @param {string} [groupId=DEFAULT_GROUP_ID]
 * @returns {Promise<WorkspaceFileEntry[]>}
 */
export async function listConversationFiles(groupId = DEFAULT_GROUP_ID) {
  return await listSharedWorkspaceFiles(groupId, { classify: classifyFile });
}
