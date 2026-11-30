import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupTrackReorderInteraction } from "./setup-track-reorder-interaction.js";

test("setupTrackReorderInteraction", () => {
  setupTrackReorderInteraction({ handleEl: null })();

  // setupTrackReorderInteraction
  const reordered = [];
  const handleEl = createMockElement("button");
  const rowEl = createMockElement("div");
  rowEl.getBoundingClientRect = () => ({ height: 48 });
  handleEl.setPointerCapture = () => {
    throw new Error("cap");
  };
  handleEl.releasePointerCapture = () => {
    throw new Error("rel");
  };
  const cleanupR = setupTrackReorderInteraction({
    handleEl,
    trackRowEl: rowEl,
    trackId: "t1",
    index: 1,
    totalTracks: 3,
    onReorder: (idx) => reordered.push(idx),
  });
  handleEl.trigger("pointerdown", { button: 2, clientY: 0 });
  handleEl.trigger("pointermove", { clientY: 50 });
  handleEl.trigger("pointerup", { clientY: 50 });

  handleEl.trigger("pointerdown", { button: 0, clientY: 0, pointerId: 1 });
  handleEl.trigger("pointermove", { clientY: 55, pointerId: 1 });
  handleEl.trigger("pointerup", { pointerId: 1 });
  handleEl.trigger("keydown", { key: "ArrowUp" });
  handleEl.trigger("keydown", { key: "ArrowDown" });
  handleEl.trigger("keydown", { key: "Enter" });
  cleanupR();
  assert.deepEqual(reordered, [2, 0, 2]);
});
