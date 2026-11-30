import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mountMockComponent } from "../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawResizeHandle } from "./shadow-claw-daw-resize-handle.js";

describe("shadow-claw-daw-resize-handle", () => {
  it("forwards shadow-claw-resize and shadow-claw-resize-end to scdaw-* and cleans up on disconnect", () => {
    const handle = new ShadowClawDawResizeHandle();
    mountMockComponent(handle);

    const received = [];
    handle.addEventListener("scdaw-resize", (e) =>
      received.push({ type: "resize", detail: e.detail }),
    );
    handle.addEventListener("scdaw-resize-end", (e) =>
      received.push({ type: "end", detail: e.detail }),
    );

    handle.connectedCallback();

    handle.dispatchEvent(
      new CustomEvent("shadow-claw-resize", { detail: { size: 320 } }),
    );
    handle.dispatchEvent(
      new CustomEvent("shadow-claw-resize-end", { detail: { size: 320 } }),
    );

    assert.equal(received.length, 2);
    assert.deepEqual(received[0], { type: "resize", detail: { size: 320 } });
    assert.deepEqual(received[1], { type: "end", detail: { size: 320 } });

    // Disconnect removes forwarders
    handle.disconnectedCallback();
    handle.dispatchEvent(
      new CustomEvent("shadow-claw-resize", { detail: { size: 400 } }),
    );
    assert.equal(received.length, 2);
  });

  it("handles missing addEventListener safely", () => {
    const handle = new ShadowClawDawResizeHandle();
    mountMockComponent(handle);
    handle.addEventListener = null;
    handle.connectedCallback();
    handle.disconnectedCallback();
  });
});
