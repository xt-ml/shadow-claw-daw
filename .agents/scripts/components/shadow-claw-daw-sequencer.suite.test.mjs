import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../shadow-claw-daw-engine/scdaw.js";

test("Performance: shadow-claw-daw-sequencer and shadow-claw-daw-timeline update in-place without rebuilding Shadow DOM on toggle_step", async () => {
  const { scdaw } = await import("../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawSequencer } =
    await import("./shadow-claw-daw-sequencer.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

  await scdaw.resetProject({ template: "basic-beat" });

  const origRaf = globalThis.requestAnimationFrame;
  const origCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  // 1. Visible ShadowClawDawSequencer with mock cells
  const sequencer = new ShadowClawDawSequencer();
  let seqHtmlSets = 0;
  let seqHtml = "";
  const mockCell = {
    dataset: { track: "trk_drums", pitch: "36", step: "1" },
    classList: {
      _active: false,
      toggle(cls, force) {
        if (cls === "active") this._active = Boolean(force);
      },
    },
  };
  sequencer.shadowRoot = {
    get innerHTML() {
      return seqHtml;
    },
    set innerHTML(v) {
      seqHtmlSets++;
      seqHtml = v;
    },
    getElementById: () => null,
    querySelector: (sel) =>
      sel === ".grid-container" ? { addEventListener() {} } : null,
    querySelectorAll: (sel) => (sel === ".seq-cell" ? [mockCell] : []),
  };

  // 2. ShadowClawDawTimeline with mock count element
  const timeline = new ShadowClawDawTimeline();
  let timelineHtmlSets = 0;
  let timelineHtml = "";
  const mockCountEl = {
    dataset: { track: "trk_drums" },
    textContent: "",
    title: "",
  };
  timeline.shadowRoot = {
    get innerHTML() {
      return timelineHtml;
    },
    set innerHTML(v) {
      timelineHtmlSets++;
      timelineHtml = v;
    },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) =>
      sel === ".scdaw-timeline__track-count" ? [mockCountEl] : [],
  };

  try {
    sequencer.connectedCallback();
    timeline.connectedCallback();

    const initialSeqSets = seqHtmlSets;
    const initialTimelineSets = timelineHtmlSets;

    await scdaw.sendCommand("toggle_step", {
      trackId: "trk_drums",
      step: 1,
      pitch: 36,
    });

    assert.equal(
      seqHtmlSets,
      initialSeqSets,
      "Visible shadow-claw-daw-sequencer must update cells in-place on toggle_step without rebuilding innerHTML",
    );
    assert.equal(
      mockCell.classList._active,
      true,
      "shadow-claw-daw-sequencer must toggle the active class on the edited cell in-place",
    );
    assert.equal(
      timelineHtmlSets,
      initialTimelineSets,
      "shadow-claw-daw-timeline must not rebuild innerHTML on toggle_step",
    );
  } finally {
    sequencer.disconnectedCallback();
    timeline.disconnectedCallback();
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
  }
});
