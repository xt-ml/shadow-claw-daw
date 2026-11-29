import {
  DEFAULT_GROUP_ID,
  deleteWorkspaceFile,
} from "shadow-claw/utils/workspace-fs";

/**
 * Deletes a file from the specified conversation's OPFS workspace.
 *
 * @param {string | undefined} groupId
 * @param {string} filename
 * @returns {Promise<{ ok: true, name: string, groupId: string }>}
 */
export async function deleteConversationFile(
  groupId = DEFAULT_GROUP_ID,
  filename,
) {
  return await deleteWorkspaceFile(groupId, filename);
}
