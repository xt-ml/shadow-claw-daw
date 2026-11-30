import test from "node:test";
import assert from "node:assert/strict";
import { mapNormalizedToValue } from "./map-normalized-to-value.js";
import { mapValueToNormalized } from "./map-value-to-normalized.js";
import { formatValueWithUnit } from "./format-value-with-unit.js";
import { calculateKnobValueFromPointer } from "./calculate-knob-value-from-pointer.js";
import { calculateKnobValueFromWheel } from "./calculate-knob-value-from-wheel.js";
import { setupKnobInteraction } from "./setup-knob-interaction.js";

test("shadow-claw-daw-knob: maps normalized 0-1 range to linear and exponential values accurately", () => {
  // Linear volume fader (0 to 1.5)
  assert.equal(mapNormalizedToValue(0.0, 0, 1.5, "linear"), 0);
  assert.equal(mapNormalizedToValue(1.0, 0, 1.5, "linear"), 1.5);
  assert.equal(mapNormalizedToValue(0.5, 0, 1.5, "linear"), 0.75);
  assert.equal(mapValueToNormalized(0.75, 0, 1.5, "linear"), 0.5);

  // Exponential frequency sweep (20 Hz to 20000 Hz)
  const midFreq = mapNormalizedToValue(0.5, 20, 20000, "exponential");
  // Middle of exponential range is sqrt(20 * 20000) = sqrt(400000) ~ 632.45 Hz
  assert.ok(Math.abs(midFreq - 632.45) < 2);
  const backToNorm = mapValueToNormalized(midFreq, 20, 20000, "exponential");
  assert.ok(Math.abs(backToNorm - 0.5) < 0.01);

  // Formats values with units
  assert.equal(formatValueWithUnit(1200, "Hz"), "1200 Hz");
  assert.equal(formatValueWithUnit(0.15, "s"), "150 ms");
  assert.equal(formatValueWithUnit(-6, "dB"), "-6 dB");
});

test("shadow-claw-daw-knob: calculateKnobValueFromPointer computes linear and exponential adjustments from pointer drag", () => {
  // Linear upward drag (e.g. startY = 100, currentY = 80 -> deltaY = +20)
  // startNorm = 0.5, sensitivity = 0.005 -> newNorm = 0.5 + 20 * 0.005 = 0.6
  const valUp = calculateKnobValueFromPointer({
    startY: 100,
    currentY: 80,
    startNorm: 0.5,
    min: 0,
    max: 10,
    scaling: "linear",
  });
  assert.equal(Math.round(valUp * 10) / 10, 6);

  // Linear downward drag (e.g. startY = 100, currentY = 120 -> deltaY = -20)
  // newNorm = 0.5 - 0.1 = 0.4 -> val = 4
  const valDown = calculateKnobValueFromPointer({
    startY: 100,
    currentY: 120,
    startNorm: 0.5,
    min: 0,
    max: 10,
    scaling: "linear",
  });
  assert.equal(Math.round(valDown * 10) / 10, 4);

  // Shift key fine-tuning (sensitivity = 0.001)
  // deltaY = +20 -> newNorm = 0.5 + 20 * 0.001 = 0.52 -> val = 5.2
  const valShift = calculateKnobValueFromPointer({
    startY: 100,
    currentY: 80,
    startNorm: 0.5,
    min: 0,
    max: 10,
    scaling: "linear",
    shiftKey: true,
  });
  assert.equal(Math.round(valShift * 10) / 10, 5.2);

  // Clamping at boundaries
  const valMax = calculateKnobValueFromPointer({
    startY: 100,
    currentY: -500,
    startNorm: 0.5,
    min: 0,
    max: 10,
  });
  assert.equal(valMax, 10);

  const valMin = calculateKnobValueFromPointer({
    startY: 100,
    currentY: 1000,
    startNorm: 0.5,
    min: 0,
    max: 10,
  });
  assert.equal(valMin, 0);

  // Missing or non-numeric coordinates returns current mapped value
  const valNoCoords = calculateKnobValueFromPointer({
    startY: null,
    currentY: null,
    startNorm: 0.5,
    min: 0,
    max: 10,
  });
  assert.equal(valNoCoords, 5);
});

test("shadow-claw-daw-knob: calculateKnobValueFromWheel adjusts knob values with step, clamping, and shift fine-tuning", () => {
  // Wheel up (deltaY < 0) increases value
  const nextUp = calculateKnobValueFromWheel({
    currentValue: 5,
    deltaY: -100,
    min: 0,
    max: 10,
    scaling: "linear",
  });
  assert.ok(nextUp > 5);

  // Wheel down (deltaY > 0) decreases value
  const nextDown = calculateKnobValueFromWheel({
    currentValue: 5,
    deltaY: 100,
    min: 0,
    max: 10,
    scaling: "linear",
  });
  assert.ok(nextDown < 5);

  // Clamped at 0
  const clampedMin = calculateKnobValueFromWheel({
    currentValue: 0,
    deltaY: 100,
    min: 0,
    max: 10,
  });
  assert.equal(clampedMin, 0);

  // Shift key fine-tuning produces smaller change
  const normalDelta =
    calculateKnobValueFromWheel({
      currentValue: 5,
      deltaY: -100,
      min: 0,
      max: 10,
      shiftKey: false,
    }) - 5;
  const shiftDelta =
    calculateKnobValueFromWheel({
      currentValue: 5,
      deltaY: -100,
      min: 0,
      max: 10,
      shiftKey: true,
    }) - 5;
  assert.ok(shiftDelta > 0 && shiftDelta < normalDelta);
});

test("shadow-claw-daw-knob: setupKnobInteraction binds pointer dragging, pointer capture, touch prevention, and value updates", () => {
  const events = [];
  const capturedPointerIds = [];
  const releasedPointerIds = [];
  let preventDefaultCalls = 0;

  const mockTarget = {
    listeners: {},
    addEventListener(event, fn, options) {
      this.listeners[event] = fn;
    },
    setPointerCapture(id) {
      capturedPointerIds.push(id);
    },
    releasePointerCapture(id) {
      releasedPointerIds.push(id);
    },
  };

  const state = {
    value: 1.2,
    min: 0.1,
    max: 4.0,
    scaling: "linear",
    defaultValue: 1.2,
    _isDragging: false,
  };

  const cleanup = setupKnobInteraction(mockTarget, {
    getState: () => state,
    onValueChange: (val) => {
      state.value = val;
      events.push({ type: "change", value: val });
    },
    onReset: (val) => {
      state.value = val;
      events.push({ type: "reset", value: val });
    },
  });

  // Pointer down captures pointer and prevents default (touch scroll prevention)
  mockTarget.listeners["pointerdown"]({
    pointerId: 42,
    clientY: 200,
    preventDefault: () => {
      preventDefaultCalls++;
    },
  });
  assert.equal(state._isDragging, true);
  assert.deepEqual(capturedPointerIds, [42]);
  assert.equal(preventDefaultCalls, 1);

  // Pointer move updates value smoothly
  mockTarget.listeners["pointermove"]({
    clientY: 150,
    shiftKey: false,
    preventDefault: () => {
      preventDefaultCalls++;
    },
  });
  assert.ok(state.value > 1.2, "Dragging up should increase value");
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "change");

  // Pointer up releases pointer capture and ends dragging
  mockTarget.listeners["pointerup"]({
    pointerId: 42,
  });
  assert.equal(state._isDragging, false);
  assert.deepEqual(releasedPointerIds, [42]);

  // Pointer move after pointerup does nothing
  const valAfterUp = state.value;
  mockTarget.listeners["pointermove"]({
    clientY: 100,
  });
  assert.equal(state.value, valAfterUp);

  // Double click resets to default
  mockTarget.listeners["dblclick"]?.();
  assert.equal(state.value, 1.2);
  assert.equal(events[events.length - 1].type, "reset");

  cleanup?.();
});
