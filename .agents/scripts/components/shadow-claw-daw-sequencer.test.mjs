import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawSequencer } from "./shadow-claw-daw-sequencer.js";
import { withBrowserGlobals } from "../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawSequencer: lifecycle, hidden/MutationObserver, syncSteps, highlight, click & keyboard", async () => {
  let mutCb = null;
  class MockMutationObserver {
    constructor(cb) {
      mutCb = cb;
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }

  await withBrowserGlobals(
    { MutationObserver: MockMutationObserver },
    async ({ flushRaf }) => {
      const commands = [];
      const previews = [];
      let stepState = { step: 0 };
      const projectObj = {
        lengthBars: 1,
        signature: [4, 4],
        tracks: [
          {
            id: "d1",
            name: "Drums",
            kind: "drums",
            notes: [{ pitch: 36, position: 0 }],
          },
          {
            id: "s1",
            name: "Bass",
            kind: "synth",
            defaultPitch: 48,
            notes: [{ pitch: 48, position: 240 }],
          },
        ],
      };

      await withPatched(
        scdaw,
        {
          project: { get: () => projectObj },
          getState: () => stepState,
          sendCommand: async (c, a) => {
            commands.push([c, a]);
            return {
              toggled: "on",
              note: { pitch: a.pitch, velocity: 0.85, duration: 240 },
            };
          },
          previewNote: (tid, p) => previews.push([tid, p]),
        },
        async () => {
          const el = new ShadowClawDawSequencer();
          const hiddenSet = new Set(["hidden"]);
          el.classList = {
            contains: (c) => hiddenSet.has(c),
          };
          const { shadowRoot } = mountMockComponent(el);

          // Connect while hidden -> defers render via _dirty
          el.connectedCallback();
          assert.equal(el._dirty, true);
          el.render(); // still hidden

          // Reveal and trigger MutationObserver
          hiddenSet.delete("hidden");
          mutCb();
          assert.equal(el._dirty, false);

          // RAF step highlight
          flushRaf();
          stepState = { step: 2 };
          flushRaf();

          // _syncSteps in place
          projectObj.tracks[0].notes.push({ pitch: 38, position: 480 });
          el._syncSteps(projectObj);
          assert.equal(el._computeRenderSignature(null), "");

          // Click & keyboard on grid container
          const grid = shadowRoot.querySelector(".grid-container");
          const cells = shadowRoot.querySelectorAll(".seq-cell");
          const tick = () => new Promise((r) => setTimeout(r, 0));
          grid.trigger("click", { target: cells[0] });
          await tick();
          grid.trigger("click", { target: createMockElement("div") }); // ignored
          grid.trigger("keydown", { key: "Enter", target: cells[1] });
          await tick();
          grid.trigger("keydown", { key: "ArrowRight", target: cells[0] });
          grid.trigger("keydown", { key: "ArrowLeft", target: cells[1] });
          grid.trigger("keydown", {
            key: "Enter",
            target: createMockElement("div"),
          });

          assert.ok(commands.some(([c]) => c === "toggle_step"));
          assert.ok(previews.length >= 2);

          el.disconnectedCallback();
        },
      );
    },
  );
});
