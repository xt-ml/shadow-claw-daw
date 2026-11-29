/** @import { ToolMetadataEntry } from "../types.js" */
import { TOOLS_METADATA } from "../shadow-claw-daw-tools-metadata.js";
import { handleToolDispatch } from "./handle-tool-dispatch.js";
import { registerNativeWebMcp as registerWebMcpTools } from "shadow-claw/utils/tool-adapter-bridge";

/**
 * Registers DAW tools with native browser WebMCP (`modelContext`) when available.
 *
 * @returns {Promise<void>}
 */
export async function registerNativeWebMcp() {
  /** @type {ToolMetadataEntry[]} */
  const toolsToRegister =
    Array.isArray(TOOLS_METADATA) && TOOLS_METADATA.length > 0
      ? TOOLS_METADATA
      : [
          {
            name: "scdaw_get_status",
            title: "Get DAW Playback & Engine Status",
            description:
              "Return current DAW playback position, audio engine state, track count, BPM, and recent bounce metrics.",
            inputSchema: { type: "object", properties: {} },
            annotations: { readOnlyHint: true, consequentialHint: false },
          },
          {
            name: "scdaw_play",
            title: "Start DAW Playback",
            description: "Start playback of the looping pattern.",
            inputSchema: { type: "object", properties: {} },
            annotations: { readOnlyHint: false, consequentialHint: false },
          },
          {
            name: "scdaw_stop",
            title: "Stop DAW Playback",
            description: "Stop playback and rewind playhead.",
            inputSchema: { type: "object", properties: {} },
            annotations: { readOnlyHint: false, consequentialHint: false },
          },
          {
            name: "scdaw_get_levels",
            title: "Get DAW Audio Meter Levels",
            description: "Read real-time peak and RMS audio decibel levels.",
            inputSchema: { type: "object", properties: {} },
            annotations: { readOnlyHint: true, consequentialHint: false },
          },
        ];

  return await registerWebMcpTools(toolsToRegister, (name, input) =>
    handleToolDispatch(name, input),
  );
}
