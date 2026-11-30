import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { createScdawRestorer } from "../../../../test/helpers/create-scdaw-restorer.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawStatusBar } from "./shadow-claw-daw-status-bar.js";

describe("shadow-claw-daw-status-bar", () => {
  let restoreScdaw;
  beforeEach(() => {
    restoreScdaw = createScdawRestorer();
  });
  afterEach(() => {
    restoreScdaw();
  });

  it("ShadowClawDawStatusBar renders, syncs reactively, dismisses errors, and cleans up", async () => {
    // Guards when shadowRoot is null
    const unmounted = new ShadowClawDawStatusBar();
    unmounted.shadowRoot = null;
    unmounted.render();
    unmounted._sync();
    unmounted.disconnectedCallback();

    let cleared = 0;
    scdaw.clearError = () => {
      cleared++;
    };

    const bar = new ShadowClawDawStatusBar();
    const { shadowRoot } = mountMockComponent(bar);

    scdaw.state.set({
      ...scdaw.state.get(),
      audio: "running",
      lastBounce: { durationSec: 2.5, peakDb: -0.5 },
      lastError: { title: "Audio", message: "Underrun" },
    });

    bar.connectedCallback();
    assert.ok(shadowRoot.innerHTML.includes("Last Bounce: 2.5s"));
    assert.equal(
      shadowRoot.getElementById("audio-stat").style.color,
      "var(--success)",
    );
    assert.ok(
      shadowRoot.getElementById("error-stat").textContent.includes("Underrun"),
    );
    assert.equal(shadowRoot.getElementById("error-stat").hidden, false);

    // Click dismiss button
    shadowRoot.getElementById("error-stat").click();
    assert.equal(cleared, 1);

    // Trigger reactive update with suspended audio and cleared error
    scdaw.state.set({
      ...scdaw.state.get(),
      audio: "suspended",
      lastBounce: null,
      lastError: null,
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(
      shadowRoot.getElementById("audio-stat").style.color,
      "var(--warning)",
    );
    assert.equal(shadowRoot.getElementById("error-stat").hidden, true);

    // Fallback when sb has no setAttribute
    const sb = shadowRoot.getElementById("scdaw-sb");
    sb.setAttribute = null;
    bar._sync();
    assert.equal(sb.message, "");

    // Re-connect exercises cleanup inside addCleanup
    bar.connectedCallback();
    bar.disconnectedCallback();
    // Second disconnect hits !_dispose branch
    bar.disconnectedCallback();

    // Missing child indicators branch
    shadowRoot.innerHTML = "<div></div>";
    bar._sync();
  });
});
