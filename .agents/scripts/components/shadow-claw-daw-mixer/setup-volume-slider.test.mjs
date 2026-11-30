import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupVolumeSlider } from "./setup-volume-slider.js";

test("setupVolumeSlider", () => {
  // Null guard
  setupVolumeSlider(null, {});

  const slider = createMockElement("input", {
    min: "0",
    max: "150",
    value: "80",
  });
  slider.getBoundingClientRect = () => ({
    height: 116,
    bottom: 116,
    top: 0,
    left: 0,
    width: 28,
    right: 28,
  });
  slider.setPointerCapture = () => {
    throw new Error("cap");
  };
  slider.releasePointerCapture = () => {
    throw new Error("rel");
  };
  slider.focus = () => {
    throw new Error("focus");
  };

  const events = [];
  setupVolumeSlider(slider, {
    onVolumeChange: (v) => events.push(["change", v]),
    onVolumeCommit: (v) => events.push(["commit", v]),
    onReset: () => events.push(["reset"]),
  });

  // move/up before down -> ignored
  slider.trigger("pointermove", { clientY: 50 });
  slider.trigger("pointerup", { pointerId: 1 });

  // pointerdown -> drag -> pointerup
  slider.trigger("pointerdown", { clientY: 58, pointerId: 1 });
  // input/change ignored while dragging
  slider.trigger("input", { target: { value: "50" } });
  slider.trigger("change", { target: { value: "50" } });
  slider.trigger("pointermove", { clientY: 20, pointerId: 1 });
  slider.trigger("pointermove", { clientY: 20, pointerId: 1 }); // same val
  slider.trigger("pointercancel", { pointerId: 1 });

  // wheel, input, change, dblclick when not dragging
  slider.trigger("wheel", { deltaY: -10, shiftKey: true });
  slider.value = "150";
  slider.trigger("wheel", { deltaY: -10 }); // already at max
  slider.trigger("input", { target: { value: "90" } });
  slider.trigger("change", { target: { value: "90" } });
  slider.trigger("dblclick");

  assert.ok(events.some(([t]) => t === "change"));
  assert.ok(events.some(([t]) => t === "commit"));
  assert.ok(events.some(([t]) => t === "reset"));
});
