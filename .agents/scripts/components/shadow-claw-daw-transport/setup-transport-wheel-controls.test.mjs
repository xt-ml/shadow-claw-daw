import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupTransportWheelControls } from "./setup-transport-wheel-controls.js";

test("setupTransportWheelControls", () => {
  // setupTransportWheelControls with null inputs and clamped values
  setupTransportWheelControls({});
  const wBpm = createMockElement("input", { value: "", min: "", max: "" });
  const wSwing = createMockElement("input", { value: "", min: "", max: "" });
  const wChanges = [];
  setupTransportWheelControls({
    bpmInput: wBpm,
    swingInput: wSwing,
    onBpmChange: (v) => wChanges.push(["bpm", v]),
    onSwingChange: (v) => wChanges.push(["swing", v]),
  });
  wBpm.trigger("wheel", { deltaY: -10, shiftKey: true });
  wBpm.value = "300";
  wBpm.trigger("wheel", { deltaY: -10 }); // already at max -> no change
  wSwing.trigger("wheel", { deltaY: -10, shiftKey: true });
  wSwing.value = "0";
  wSwing.trigger("wheel", { deltaY: 10 }); // already at min -> no change
  assert.deepEqual(wChanges, [
    ["bpm", 125],
    ["swing", 5],
  ]);
});
