import test from "node:test";
import assert from "node:assert/strict";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawEditor } from "./shadow-claw-daw-editor.js";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawEditor: lifecycle, render, syncNotes, track select, chord, cells, velocity", async () => {
  await withBrowserGlobals({}, async ({ window }) => {
    const commands = [];
    const previews = [];
    const selected = [];
    const projectObj = {
      lengthBars: 1,
      signature: [4, 4],
      tracks: [
        {
          id: "t-synth",
          name: "Lead",
          kind: "synth",
          notes: [{ pitch: 60, position: 0, duration: 240, velocity: 0.8 }],
        },
        { id: "t-drums", name: "Drums", kind: "drums", notes: [] },
      ],
    };

    await withPatched(
      scdaw,
      {
        project: { get: () => projectObj },
        selectedTrackId: { get: () => "t-synth" },
        state: { get: () => ({ positionPpqn: 480 }) },
        selectTrack: (id) => selected.push(id),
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
        const el = new ShadowClawDawEditor();
        // Null guards
        el.shadowRoot = null;
        el.render();
        el._syncNotes(projectObj.tracks[0], 16);
        el._renderSkeleton(projectObj, projectObj.tracks[0], 16);
        el._attachEventListeners();

        const { shadowRoot } = mountMockComponent(el);
        el.connectedCallback();

        // In-place sync when notes change on same track
        projectObj.tracks[0].notes.push({
          pitch: 64,
          position: 240,
          duration: 240,
          velocity: 0.9,
        });
        el.render();

        // Scroll tracking
        const gridArea = shadowRoot.querySelector(".grid-area");
        gridArea.scrollTop = 100;
        gridArea.scrollLeft = 40;
        gridArea.trigger("scroll");
        assert.equal(el._gridScrollTop, 100);

        // Clear notes & add chord
        shadowRoot.getElementById("clear-track-notes-btn").click();
        const chordSel = shadowRoot.getElementById("add-chord-select");
        chordSel.value = "C:maj";
        chordSel.trigger("change");

        // Cell click & keyboard navigation (Enter, ArrowRight/Left/Up/Down)
        const cells = shadowRoot.querySelectorAll(".pr-cell");
        cells[0].click();
        cells[0].trigger("keydown", { key: "Enter" });
        cells[0].trigger("keydown", { key: "ArrowRight" });
        cells[0].trigger("keydown", { key: "ArrowLeft" });
        cells[0].trigger("keydown", { key: "ArrowUp" });
        cells[0].trigger("keydown", { key: "ArrowDown" });

        // Velocity stalk keydown & pointer drag
        const stalks = shadowRoot.querySelectorAll(".vel-stalk");
        stalks[0].trigger("keydown", { key: "ArrowUp", shiftKey: true });
        stalks[0].trigger("keydown", { key: "ArrowDown" });
        stalks[0].trigger("keydown", { key: "Escape" });
        stalks[0].trigger("pointerdown", { clientY: 15 });
        window.dispatchEvent({ type: "pointermove", clientY: 10 });
        window.dispatchEvent({ type: "pointerup" });

        // Track select change
        const trackSel = shadowRoot.getElementById("track-select");
        trackSel.value = "t-drums";
        trackSel.trigger("change");
        assert.deepEqual(selected, ["t-drums"]);

        assert.ok(commands.some(([c]) => c === "clear_notes"));
        assert.ok(commands.some(([c]) => c === "write_notes"));
        assert.ok(commands.some(([c]) => c === "toggle_step"));
        assert.ok(commands.some(([c]) => c === "set_step_velocity"));
        el.disconnectedCallback();
      },
    );
  });
});
