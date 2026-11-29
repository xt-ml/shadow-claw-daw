/**
 * .agents/scripts/components/shadow-claw-daw-resize-handle.js
 *
 * Accessible, touch-friendly split-pane resize handle Web Component (<shadow-claw-daw-resize-handle>).
 * Delegates to ShadowClaw's shared `<shadow-claw-resize-handle>` base element while
 * preserving the `scdaw-resize` / `scdaw-resize-end` custom event contract.
 */

/**
 * .agents/scripts/components/shadow-claw-daw-resize-handle.js
 *
 * Accessible, touch-friendly split-pane resize handle Web Component (<shadow-claw-daw-resize-handle>).
 * Delegates to ShadowClaw's shared `<shadow-claw-resize-handle>` base element while
 * preserving the `scdaw-resize` / `scdaw-resize-end` custom event contract.
 */

/** @import { ShadowClawElement } from "shadow-claw/components/shadow-claw-element" */

import { defineElement } from "shadow-claw/components/shadow-claw-element";
import { ShadowClawResizeHandle } from "shadow-claw/components/shadow-claw-resize-handle";

const BaseResizeHandle = /** @type {typeof ShadowClawElement} */ (
  /** @type {unknown} */ (ShadowClawResizeHandle)
);

/**
 * Split-pane resize handle element wrapping `<shadow-claw-resize-handle>`.
 */
export class ShadowClawDawResizeHandle extends BaseResizeHandle {
  /**
   * Lifecycle hook attaching `shadow-claw-resize` and `shadow-claw-resize-end` forwarders.
   *
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();

    if (typeof this.addEventListener === "function") {
      /** @param {Event} e */
      const onResize = (e) => {
        const customEvent = /** @type {CustomEvent<any>} */ (e);
        this.dispatchEvent(
          new CustomEvent("scdaw-resize", {
            bubbles: true,
            composed: true,
            detail: customEvent.detail,
          }),
        );
      };
      /** @param {Event} e */
      const onResizeEnd = (e) => {
        const customEvent = /** @type {CustomEvent<any>} */ (e);
        this.dispatchEvent(
          new CustomEvent("scdaw-resize-end", {
            bubbles: true,
            composed: true,
            detail: customEvent.detail,
          }),
        );
      };
      this.addEventListener("shadow-claw-resize", onResize);
      this.addEventListener("shadow-claw-resize-end", onResizeEnd);
      this.addCleanup(() => {
        this.removeEventListener("shadow-claw-resize", onResize);
        this.removeEventListener("shadow-claw-resize-end", onResizeEnd);
      });
    }
  }
}

defineElement(
  "shadow-claw-daw-resize-handle",
  /** @type {CustomElementConstructor} */ (
    /** @type {unknown} */ (ShadowClawDawResizeHandle)
  ),
);
