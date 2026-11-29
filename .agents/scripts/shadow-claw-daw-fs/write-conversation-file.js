/** @import { WorkspaceFileSaveResult } from "shadow-claw/utils/workspace-fs" */
import {
  DEFAULT_GROUP_ID,
  saveWorkspaceFile as saveSharedWorkspaceFile,
} from "shadow-claw/utils/workspace-fs";

/**
 * Writes a file to a conversation's OPFS workspace and notifies listeners.
 *
 * @param {string | undefined} groupId
 * @param {string} filename
 * @param {unknown} content
 * @param {Record<string, any>} [_options={}]
 * @returns {Promise<WorkspaceFileSaveResult>}
 */
export async function writeConversationFile(
  groupId = DEFAULT_GROUP_ID,
  filename,
  content,
  _options = {},
) {
  return await saveSharedWorkspaceFile(groupId, filename, content, {
    eventName: "scdaw-file-saved",
  });
}
