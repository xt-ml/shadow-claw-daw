import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupBpmDragControl } from "./setup-bpm-drag-control.js";

test("setupBpmDragControl", () => {
  // Null guard
  const noop = setupBpmDragControl({ bpmInput: null });
  noop();

  const bpmInput = createMockElement("input", { value: "", min: "", max: "" });
  let blurCalled = 0;
  let focusCalled = 0;
  let selectCalled = 0;
  bpmInput.blur = () => blurCalled++;
  bpmInput.focus = () => focusCalled++;
  bpmInput.select = () => selectCalled++;
  bpmInput.setPointerCapture = () => {
    throw new Error("no capture");
  };
  bpmInput.releasePointerCapture = () => {
    throw new Error("no release");
  };

  const changes = [];
  const cleanup = setupBpmDragControl({
    bpmInput,
    onBpmChange: (v) => changes.push(v),
  });

  // pointermove / pointerup before pointerdown -> ignored
  bpmInput.trigger("pointermove", { clientY: 50 });
  bpmInput.trigger("pointerup", { pointerId: 1 });

  // click without drag -> focus + select
  bpmInput.trigger("pointerdown", { clientY: 100, pointerId: 1 });
  bpmInput.trigger("pointermove", { clientY: 99, pointerId: 1 }); // < 2px
  bpmInput.trigger("pointerup", { pointerId: 1 });
  assert.equal(focusCalled, 1);
  assert.equal(selectCalled, 1);

  // drag >= 2px -> changes value, blurs on up
  bpmInput.value = "120";
  bpmInput.trigger("pointerdown", { clientY: 100, pointerId: 2 });
  bpmInput.trigger("pointermove", { clientY: 80, pointerId: 2 });
  bpmInput.trigger("pointermove", { clientY: 80, pointerId: 2 }); // same value -> no extra callback
  bpmInput.trigger("pointercancel", { pointerId: 2 });
  assert.ok(changes.length >= 1);
  assert.equal(blurCalled, 1);
  cleanup();
});
