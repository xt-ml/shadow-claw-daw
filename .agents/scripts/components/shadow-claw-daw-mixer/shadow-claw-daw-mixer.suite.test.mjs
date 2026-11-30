import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { computeMeterSegments } from "./compute-meter-segments.js";
import { formatDb } from "./format-db.js";
import { calculateSliderValueFromPointer } from "./calculate-slider-value-from-pointer.js";
import { calculateSliderValueFromWheel } from "./calculate-slider-value-from-wheel.js";
import { shouldPreserveMixerDom } from "./should-preserve-mixer-dom.js";
import { setupVolumeSlider } from "./setup-volume-slider.js";

test("shadow-claw-daw-mixer: computes 12-segment meter levels and formats decibels", () => {
  // Clipping / 0 dB
  const topSegments = computeMeterSegments(0, 12);
  assert.equal(topSegments.litCount, 12);
  assert.equal(topSegments.isClipping, false);

  // -12 dB (should light around 9 segments out of 12 for -48 to 0 dB range)
  const midSegments = computeMeterSegments(-12, 12);
  assert.ok(midSegments.litCount >= 8 && midSegments.litCount <= 10);

  // -100 dB (silence)
  const silentSegments = computeMeterSegments(-100, 12);
  assert.equal(silentSegments.litCount, 0);

  // Format dB
  assert.equal(formatDb(0), "0.0 dB");
  assert.equal(formatDb(-6.02), "-6.0 dB");
  assert.equal(formatDb(-100), "-∞ dB");
});

test("shadow-claw-daw-mixer: calculateSliderValueFromPointer computes vertical fader level from pointer coordinate accurately", () => {
  const rect = { top: 100, bottom: 220, height: 120 };
  // Track volume fader (min 0, max 150)
  // Clicking top (clientY = 100) -> max 150
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 100,
      rect,
      min: 0,
      max: 150,
      padding: 8,
    }),
    150,
  );
  // Clicking bottom (clientY = 220) -> min 0
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 220,
      rect,
      min: 0,
      max: 150,
      padding: 8,
    }),
    0,
  );
  // Center (clientY = 160) -> 75
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 160,
      rect,
      min: 0,
      max: 150,
      padding: 8,
    }),
    75,
  );
  // Dragging above top (clientY = 50) -> clamps to max 150
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 50,
      rect,
      min: 0,
      max: 150,
      padding: 8,
    }),
    150,
  );
  // Dragging below bottom (clientY = 300) -> clamps to min 0
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 300,
      rect,
      min: 0,
      max: 150,
      padding: 8,
    }),
    0,
  );

  // Master fader (min 0, max 100)
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 100,
      rect,
      min: 0,
      max: 100,
      padding: 8,
    }),
    100,
  );
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 160,
      rect,
      min: 0,
      max: 100,
      padding: 8,
    }),
    50,
  );
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 220,
      rect,
      min: 0,
      max: 100,
      padding: 8,
    }),
    0,
  );

  // Fallback for zero or missing rect
  assert.equal(
    calculateSliderValueFromPointer({
      clientY: 100,
      rect: null,
      min: 0,
      max: 100,
    }),
    0,
  );
});

test("shadow-claw-daw-mixer: calculateSliderValueFromWheel increments and decrements volume with clamping and shift-key fine tuning", () => {
  // Master fader: scroll up (negative deltaY) increases volume
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 80,
      deltaY: -100,
      min: 0,
      max: 100,
      step: 2,
    }),
    82,
  );
  // Master fader: scroll down (positive deltaY) decreases volume
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 80,
      deltaY: 100,
      min: 0,
      max: 100,
      step: 2,
    }),
    78,
  );
  // Clamping at maximum (100)
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 99,
      deltaY: -100,
      min: 0,
      max: 100,
      step: 2,
    }),
    100,
  );
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 100,
      deltaY: -100,
      min: 0,
      max: 100,
      step: 2,
    }),
    100,
  );
  // Clamping at minimum (0)
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 1,
      deltaY: 100,
      min: 0,
      max: 100,
      step: 2,
    }),
    0,
  );
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 0,
      deltaY: 100,
      min: 0,
      max: 100,
      step: 2,
    }),
    0,
  );

  // Track fader: can reach up to 150
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 148,
      deltaY: -100,
      min: 0,
      max: 150,
      step: 2,
    }),
    150,
  );

  // Shift-key fine tuning (step of 1 instead of 2)
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 80,
      deltaY: -100,
      min: 0,
      max: 100,
      step: 2,
      shiftKey: true,
    }),
    81,
  );
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 80,
      deltaY: 100,
      min: 0,
      max: 100,
      step: 2,
      shiftKey: true,
    }),
    79,
  );

  // deltaY = 0 does not change value
  assert.equal(
    calculateSliderValueFromWheel({
      currentValue: 80,
      deltaY: 0,
      min: 0,
      max: 100,
    }),
    80,
  );
});

test("shadow-claw-daw-mixer: shouldPreserveMixerDom determines when mixer DOM should be updated in-place vs re-rendered", () => {
  // Same track IDs in sequence with container -> preserve
  assert.equal(
    shouldPreserveMixerDom({
      renderedTrackIds: ["trk_drums", "trk_bass"],
      targetTrackIds: ["trk_drums", "trk_bass"],
      hasContainer: true,
    }),
    true,
  );

  // Missing container -> re-render needed
  assert.equal(
    shouldPreserveMixerDom({
      renderedTrackIds: ["trk_drums", "trk_bass"],
      targetTrackIds: ["trk_drums", "trk_bass"],
      hasContainer: false,
    }),
    false,
  );

  // Different track count -> re-render needed
  assert.equal(
    shouldPreserveMixerDom({
      renderedTrackIds: ["trk_drums"],
      targetTrackIds: ["trk_drums", "trk_bass"],
      hasContainer: true,
    }),
    false,
  );

  // Different track IDs -> re-render needed
  assert.equal(
    shouldPreserveMixerDom({
      renderedTrackIds: ["trk_drums", "trk_bass"],
      targetTrackIds: ["trk_drums", "trk_lead"],
      hasContainer: true,
    }),
    false,
  );
});

test("shadow-claw-daw-mixer: setupVolumeSlider binds pointer dragging, wheel scrolling, and reset events", () => {
  const capturedEvents = [];
  const volumeChanges = [];
  let resetCalled = false;

  const mockSlider = {
    min: "0",
    max: "150",
    value: "100",
    listeners: {},
    addEventListener(event, fn, options) {
      this.listeners[event] = fn;
    },
    getBoundingClientRect() {
      return { top: 100, bottom: 220, height: 120 };
    },
    setPointerCapture(id) {
      capturedEvents.push(`capture-${id}`);
    },
    releasePointerCapture(id) {
      capturedEvents.push(`release-${id}`);
    },
    focus() {
      capturedEvents.push("focus");
    },
  };

  setupVolumeSlider(mockSlider, {
    onVolumeChange(val) {
      volumeChanges.push(val);
    },
    onReset() {
      resetCalled = true;
    },
  });

  // Verify listeners were attached
  assert.ok(typeof mockSlider.listeners.pointerdown === "function");
  assert.ok(typeof mockSlider.listeners.pointermove === "function");
  assert.ok(typeof mockSlider.listeners.pointerup === "function");
  assert.ok(typeof mockSlider.listeners.pointercancel === "function");
  assert.ok(typeof mockSlider.listeners.wheel === "function");
  assert.ok(typeof mockSlider.listeners.dblclick === "function");

  // 1. Pointerdown (click/touch) initiates drag and sets initial value
  let prevented = false;
  mockSlider.listeners.pointerdown({
    pointerId: 42,
    clientY: 160, // center -> 75
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.equal(mockSlider._isDragging, true);
  assert.equal(mockSlider.value, "75");
  assert.deepEqual(volumeChanges, [75]);
  assert.ok(capturedEvents.includes("capture-42"));
  assert.ok(capturedEvents.includes("focus"));

  // 2. Pointermove (drag) updates value smoothly
  mockSlider.listeners.pointermove({
    pointerId: 42,
    clientY: 100, // top -> 150
  });
  assert.equal(mockSlider.value, "150");
  assert.deepEqual(volumeChanges, [75, 150]);

  // 3. Pointerup ends drag
  mockSlider.listeners.pointerup({
    pointerId: 42,
  });
  assert.equal(mockSlider._isDragging, false);
  assert.ok(capturedEvents.includes("release-42"));

  // 4. Pointermove after pointerup does NOT update
  mockSlider.listeners.pointermove({
    pointerId: 42,
    clientY: 220,
  });
  assert.equal(mockSlider.value, "150"); // unchanged
  assert.deepEqual(volumeChanges, [75, 150]); // no new change

  // 5. Mouse wheel adjusts value
  let wheelPrevented = false;
  mockSlider.listeners.wheel({
    deltaY: 100, // scroll down -> -2
    preventDefault: () => {
      wheelPrevented = true;
    },
  });
  assert.equal(wheelPrevented, true);
  assert.equal(mockSlider.value, "148");
  assert.deepEqual(volumeChanges, [75, 150, 148]);

  // Mouse wheel scroll up -> +2
  mockSlider.listeners.wheel({
    deltaY: -100,
    preventDefault: () => {},
  });
  assert.equal(mockSlider.value, "150");
  assert.deepEqual(volumeChanges, [75, 150, 148, 150]);

  // 6. Double click triggers reset
  mockSlider.listeners.dblclick({});
  assert.equal(resetCalled, true);
});

test("shadow-claw-daw-mixer: setupVolumeSlider suppresses duplicate input during drag and invokes onVolumeCommit once on pointerup", () => {
  const liveChanges = [];
  const commits = [];

  const mockSlider = {
    min: "0",
    max: "150",
    value: "100",
    listeners: {},
    addEventListener(event, fn) {
      this.listeners[event] = fn;
    },
    getBoundingClientRect() {
      return { top: 100, bottom: 220, height: 120 };
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    focus() {},
  };

  setupVolumeSlider(mockSlider, {
    onVolumeChange(val) {
      liveChanges.push(val);
    },
    onVolumeCommit(val) {
      commits.push(val);
    },
  });

  mockSlider.listeners.pointerdown({
    pointerId: 1,
    clientY: 160,
    preventDefault() {},
  });
  // Native input firing while dragging must NOT double-dispatch
  mockSlider.listeners.input({ target: { value: "75" } });
  mockSlider.listeners.pointermove({ pointerId: 1, clientY: 130 });
  mockSlider.listeners.input({ target: { value: "113" } });

  assert.equal(
    liveChanges.length,
    2,
    "Expected 2 live updates, no duplicate input dispatch",
  );
  assert.equal(commits.length, 0, "No commit before pointerup");

  mockSlider.listeners.pointerup({ pointerId: 1 });
  assert.deepEqual(
    commits,
    [liveChanges[1]],
    "Expected exactly 1 commit on pointerup",
  );
});

test("shadow-claw-daw-mixer: clicking or releasing track slider/knob does not trigger scdaw.selectTrack", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawMixer } = await import("./shadow-claw-daw-mixer.js");

  await scdaw.resetProject({ template: "basic-beat" });
  const tracks = scdaw.project.get().tracks;
  scdaw.selectTrack(tracks[0].id);
  const targetTrackId = tracks[1].id;

  const mixer = new ShadowClawDawMixer();
  const stripListeners = {};
  const mockStrip = {
    dataset: { track: targetTrackId },
    addEventListener(evt, fn) {
      stripListeners[evt] = fn;
    },
  };

  mixer.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) =>
      sel === ".strip[data-track]" ? [mockStrip] : [],
  };

  mixer.render();

  // Simulate click bubbling up from .vol-slider or shadow-claw-daw-knob inside the strip
  stripListeners.click({
    target: {
      closest: (s) =>
        s.includes("input") || s.includes("shadow-claw-daw-knob") ? {} : null,
    },
  });

  assert.equal(
    scdaw.selectedTrackId.get(),
    tracks[0].id,
    "Releasing a track slider or knob must not switch selectedTrackId",
  );
});
