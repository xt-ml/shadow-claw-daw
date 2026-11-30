import test from "node:test";
import assert from "node:assert/strict";
import { calculateKnobValueFromWheel } from "./calculate-knob-value-from-wheel.js";

test("calculateKnobValueFromWheel handles zero delta, up/down, shiftKey, and exponential scaling", () => {
  assert.equal(
    calculateKnobValueFromWheel({ currentValue: 0.5, deltaY: 0 }),
    0.5,
  );
  assert.equal(
    calculateKnobValueFromWheel({
      currentValue: 5,
      deltaY: 0,
      min: 0,
      max: 1,
    }),
    1,
  );

  const up = calculateKnobValueFromWheel({
    currentValue: 0.5,
    deltaY: -100,
  });
  assert.ok(up > 0.5);

  const down = calculateKnobValueFromWheel({
    currentValue: 0.5,
    deltaY: 100,
  });
  assert.ok(down < 0.5);

  const fineUp = calculateKnobValueFromWheel({
    currentValue: 0.5,
    deltaY: -100,
    shiftKey: true,
  });
  assert.ok(fineUp > 0.5 && fineUp < up);

  const expUp = calculateKnobValueFromWheel({
    currentValue: 200,
    deltaY: -100,
    min: 20,
    max: 20000,
    scaling: "exponential",
  });
  assert.ok(expUp > 200);
});
