import test from "node:test";
import assert from "node:assert/strict";
import { setupKnobInteraction } from "./setup-knob-interaction.js";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";

test("setupKnobInteraction handles null target, pointer drag, capture errors, dblclick, wheel, and cleanup", () => {
  const noop = setupKnobInteraction(null, {});
  assert.equal(typeof noop, "function");
  noop();

  const el = createMockElement("div");
  const state = {
    value: 0.5,
    min: 0,
    max: 1,
    scaling: "linear",
    defaultValue: 0.25,
    _isDragging: false,
  };
  const changes = [];
  const commits = [];
  const resets = [];

  // Force setPointerCapture / releasePointerCapture to throw once
  el.setPointerCapture = () => {
    throw new Error("no capture");
  };
  el.releasePointerCapture = () => {
    throw new Error("no release");
  };

  const cleanup = setupKnobInteraction(el, {
    getState: () => state,
    onValueChange: (v) => {
      state.value = v;
      changes.push(v);
    },
    onCommit: (v) => commits.push(v),
    onReset: (v) => {
      state.value = v;
      resets.push(v);
    },
  });

  // pointermove & pointerup while not dragging -> ignored
  el.trigger("pointermove", { clientY: 50 });
  el.trigger("pointerup", { pointerId: 1 });
  assert.equal(changes.length, 0);
  assert.equal(commits.length, 0);

  // pointerdown -> pointermove (same Y, then changed Y, then shiftKey) -> pointerup (with pointerId)
  el.trigger("pointerdown", { clientY: 100, pointerId: 1 });
  assert.equal(state._isDragging, true);
  el.trigger("pointermove", { clientY: 100, shiftKey: false });
  assert.equal(changes.length, 0);
  el.trigger("pointermove", { clientY: 50, shiftKey: false });
  assert.equal(changes.length, 1);
  el.trigger("pointermove", { clientY: 40, shiftKey: true });
  assert.equal(changes.length, 2);
  el.trigger("pointerup", { pointerId: 1 });
  assert.equal(state._isDragging, false);
  assert.equal(commits.length, 1);

  // pointerdown -> pointercancel without pointerId
  el.trigger("pointerdown", { clientY: 100, pointerId: 2 });
  el.trigger("pointercancel", { pointerId: null });
  assert.equal(commits.length, 2);

  // dblclick resets to defaultValue, then fallback to min, then fallback to 0
  el.trigger("dblclick");
  assert.equal(resets[0], 0.25);

  delete state.defaultValue;
  state.min = 0.1;
  el.trigger("dblclick");
  assert.equal(resets[1], 0.1);

  // Wheel with deltaY === 0 (no change) and deltaY !== 0 (change)
  const beforeWheel = changes.length;
  el.trigger("wheel", { deltaY: 0 });
  assert.equal(changes.length, beforeWheel);
  el.trigger("wheel", { deltaY: -100, shiftKey: true });
  assert.equal(changes.length, beforeWheel + 1);

  // Cleanup removes all listeners
  cleanup();
  const afterCleanup = changes.length;
  el.trigger("wheel", { deltaY: -100 });
  assert.equal(changes.length, afterCleanup);

  // Fallback when getState returns undefined
  const el2 = createMockElement("div");
  const c2 = setupKnobInteraction(el2, {
    getState: () => undefined,
    onValueChange: () => {},
    onCommit: () => {},
    onReset: (v) => resets.push(v),
  });
  el2.trigger("pointerdown", { clientY: 100, pointerId: 1 });
  el2.trigger("pointermove", { clientY: 50 });
  el2.trigger("pointerup", { pointerId: 1 });
  el2.trigger("wheel", { deltaY: -100 });
  el2.trigger("dblclick");
  assert.equal(resets[resets.length - 1], 0);
  c2();
});
