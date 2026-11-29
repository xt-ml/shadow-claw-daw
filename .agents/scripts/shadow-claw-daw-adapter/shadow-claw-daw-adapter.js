/** @import { DawEngineState } from "../types.js" */
import { TOOLS_METADATA } from "../shadow-claw-daw-tools-metadata.js";
import { createToolAdapterBridge } from "shadow-claw/utils/tool-adapter-bridge";
import { handleToolDispatch } from "./handle-tool-dispatch.js";
import { scdaw } from "../shadow-claw-daw-engine/scdaw.js";
import "../shadow-claw-daw-element.js";

/** @type {Record<string, any> | null} */
let lastBroadcastProjectRef = null;

/**
 * Builds the state snapshot payload broadcast to adapter clients.
 *
 * @returns {{ type: string, state: DawEngineState, project?: Record<string, any> }}
 */
function buildSnapshotPayload() {
  const projRef = scdaw.project.get();
  /** @type {{ type: string, state: DawEngineState, project?: Record<string, any> }} */
  const payload = {
    type: "snapshot",
    state: scdaw.getState(),
  };
  if (projRef !== lastBroadcastProjectRef) {
    lastBroadcastProjectRef = projRef;
    payload.project = scdaw.getProject();
  }
  return payload;
}

const bridge = createToolAdapterBridge({
  lockName: "shadow-claw-daw-engine",
  commandsChannel: "scdaw-commands",
  resultsChannel: "scdaw-results",
  stateChannel: "scdaw-state",
  tools: TOOLS_METADATA,
  dispatch: (name, params) => handleToolDispatch(name, params),
  getStateSnapshot: () => buildSnapshotPayload(),
  shouldBroadcastInterval: () => Boolean(scdaw.getState().playing),
  broadcastIntervalMs: 100,
  onLeaderChange: (isLeader) => {
    scdaw._updateState({ isLeader });
  },
});

/**
 * Initializes the DAW WebMCP and BroadcastChannel tool adapter bridge.
 *
 * @param {HTMLElement | null} [_container]
 * @returns {Promise<void>}
 */
export async function init(_container) {
  return await bridge.init();
}
