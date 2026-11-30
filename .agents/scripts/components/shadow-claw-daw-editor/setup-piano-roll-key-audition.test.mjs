import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupPianoRollKeyAudition } from "./setup-piano-roll-key-audition.js";

test("setupPianoRollKeyAudition", () => {
  setupPianoRollKeyAudition(null);
  const gridArea = createMockElement("div");
  const k60 = createMockElement("div", { class: "pr-key", "data-pitch": "60" });
  const k62 = createMockElement("div", { class: "pr-key", "data-pitch": "62" });
  k60.setPointerCapture = () => {
    throw new Error("cap");
  };
  let pointTarget = k62;
  const mockRoot = {
    elementFromPoint: () => pointTarget,
    contains: () => true,
  };
  const previews = [];
  setupPianoRollKeyAudition(gridArea, {
    root: mockRoot,
    getTrackId: () => "t1",
    previewNote: (tid, p) => previews.push([tid, p]),
  });

  gridArea.trigger("pointerdown", { button: 2, target: k60, pointerId: 1 });
  gridArea.trigger("pointerdown", {
    button: 0,
    target: createMockElement("div"),
    pointerId: 1,
  });
  gridArea.trigger("pointerdown", { button: 0, target: k60, pointerId: 1 });
  // Move to same pitch (no duplicate), then move to k62 (glissando), then mouse with buttons=0 (cancel)
  pointTarget = k60;
  gridArea.trigger("pointermove", {
    pointerId: 1,
    clientX: 10,
    clientY: 10,
    pointerType: "mouse",
    buttons: 1,
  });
  pointTarget = k62;
  gridArea.trigger("pointermove", {
    pointerId: 1,
    clientX: 10,
    clientY: 30,
    pointerType: "mouse",
    buttons: 1,
  });
  gridArea.trigger("pointermove", {
    pointerId: 1,
    clientX: 10,
    clientY: 30,
    pointerType: "mouse",
    buttons: 0,
  });
  // Second pointer down + up + click suppression + unsuppressed click + keydown
  gridArea.trigger("pointerdown", { button: 0, target: k60, pointerId: 2 });
  gridArea.trigger("pointerup", { pointerId: 2 });
  gridArea.trigger("click", { target: k60 }); // suppressed
  gridArea.trigger("click", { target: k60 }); // fires audition
  gridArea.trigger("keydown", { key: "Enter", target: k62 });
  gridArea.trigger("keydown", { key: "Escape", target: k62 });
  gridArea.trigger("pointercancel", { pointerId: 99 });
  gridArea.trigger("lostpointercapture", { pointerId: 99 });
  assert.ok(previews.length >= 4);
});
