import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { SHARED_STYLES } from "../.agents/scripts/components/shadow-claw-daw-styles/shared-styles.js";
import { scdaw } from "../.agents/scripts/shadow-claw-daw-engine/scdaw.js";
import { mapNormalizedToValue } from "../.agents/scripts/components/shadow-claw-daw-knob/map-normalized-to-value.js";
import { mapValueToNormalized } from "../.agents/scripts/components/shadow-claw-daw-knob/map-value-to-normalized.js";
import { formatValueWithUnit } from "../.agents/scripts/components/shadow-claw-daw-knob/format-value-with-unit.js";
import { calculateKnobValueFromPointer } from "../.agents/scripts/components/shadow-claw-daw-knob/calculate-knob-value-from-pointer.js";
import { calculateKnobValueFromWheel } from "../.agents/scripts/components/shadow-claw-daw-knob/calculate-knob-value-from-wheel.js";
import { setupKnobInteraction } from "../.agents/scripts/components/shadow-claw-daw-knob/setup-knob-interaction.js";
import { filterBrowserItems } from "../.agents/scripts/components/shadow-claw-daw-browser/filter-browser-items.js";
import { ShadowClawDawBrowser } from "../.agents/scripts/components/shadow-claw-daw-browser/shadow-claw-daw-browser.js";
import { computeTimelineTicks } from "../.agents/scripts/components/shadow-claw-daw-timeline/compute-timeline-ticks.js";
import { computeClipOverlapLayout } from "../.agents/scripts/components/shadow-claw-daw-timeline/compute-clip-overlap-layout.js";
import { calculateClipDragPosition } from "../.agents/scripts/components/shadow-claw-daw-timeline/calculate-clip-drag-position.js";
import { calculateClipResize } from "../.agents/scripts/components/shadow-claw-daw-timeline/calculate-clip-resize.js";
import { calculateClipKeyboardNudge } from "../.agents/scripts/components/shadow-claw-daw-timeline/calculate-clip-keyboard-nudge.js";
import { setupClipInteraction } from "../.agents/scripts/components/shadow-claw-daw-timeline/setup-clip-interaction.js";
import { calculateTrackReorderIndex } from "../.agents/scripts/components/shadow-claw-daw-timeline/calculate-track-reorder-index.js";
import { setupTrackReorderInteraction } from "../.agents/scripts/components/shadow-claw-daw-timeline/setup-track-reorder-interaction.js";
import { pitchToPianoRollRow } from "../.agents/scripts/components/shadow-claw-daw-editor/pitch-to-piano-roll-row.js";
import { pianoRollRowToPitch } from "../.agents/scripts/components/shadow-claw-daw-editor/piano-roll-row-to-pitch.js";
import { computeCellActiveMap } from "../.agents/scripts/components/shadow-claw-daw-editor/compute-cell-active-map.js";
import { shouldPreserveEditorDom } from "../.agents/scripts/components/shadow-claw-daw-editor/should-preserve-editor-dom.js";
import { resolveEditorScrollPosition } from "../.agents/scripts/components/shadow-claw-daw-editor/resolve-editor-scroll-position.js";
import { computeStepVelocity } from "../.agents/scripts/components/shadow-claw-daw-editor/compute-step-velocity.js";
import { calculateVelocityFromPointer } from "../.agents/scripts/components/shadow-claw-daw-editor/calculate-velocity-from-pointer.js";
import { getDeviceChainForTrack } from "../.agents/scripts/components/shadow-claw-daw-devices/get-device-chain-for-track.js";
import { renderDeviceControls } from "../.agents/scripts/components/shadow-claw-daw-devices/render-device-controls.js";
import { shouldPreserveDevicesDom } from "../.agents/scripts/components/shadow-claw-daw-devices/should-preserve-devices-dom.js";
import { ShadowClawDawDevices } from "../.agents/scripts/components/shadow-claw-daw-devices/shadow-claw-daw-devices.js";
import { computeMeterSegments } from "../.agents/scripts/components/shadow-claw-daw-mixer/compute-meter-segments.js";
import { formatDb } from "../.agents/scripts/components/shadow-claw-daw-mixer/format-db.js";
import { calculateSliderValueFromPointer } from "../.agents/scripts/components/shadow-claw-daw-mixer/calculate-slider-value-from-pointer.js";
import { calculateSliderValueFromWheel } from "../.agents/scripts/components/shadow-claw-daw-mixer/calculate-slider-value-from-wheel.js";
import { shouldPreserveMixerDom } from "../.agents/scripts/components/shadow-claw-daw-mixer/should-preserve-mixer-dom.js";
import { setupVolumeSlider } from "../.agents/scripts/components/shadow-claw-daw-mixer/setup-volume-slider.js";
import { formatPosition } from "../.agents/scripts/components/shadow-claw-daw-transport/format-position.js";
import { calculateTransportWheelValue } from "../.agents/scripts/components/shadow-claw-daw-transport/calculate-transport-wheel-value.js";
import { setupTransportWheelControls } from "../.agents/scripts/components/shadow-claw-daw-transport/setup-transport-wheel-controls.js";
import { calculateBpmDragValue } from "../.agents/scripts/components/shadow-claw-daw-transport/calculate-bpm-drag-value.js";
import { setupBpmDragControl } from "../.agents/scripts/components/shadow-claw-daw-transport/setup-bpm-drag-control.js";
import { shouldPromptRecordOptions } from "../.agents/scripts/components/shadow-claw-daw-transport/should-prompt-record-options.js";
import { formatTelemetryStatus } from "../.agents/scripts/components/shadow-claw-daw-status-bar/format-telemetry-status.js";
import { resolveWorkbenchPanels } from "../.agents/scripts/components/shadow-claw-daw-workbench/resolve-workbench-panels.js";
import { resolveWorkbenchResponsiveLayout } from "../.agents/scripts/components/shadow-claw-daw-workbench/resolve-workbench-responsive-layout.js";
import { resolveDropAction } from "../.agents/scripts/components/shadow-claw-daw-workbench/resolve-drop-action.js";
import { resolveWorkbenchFullscreenState } from "../.agents/scripts/components/shadow-claw-daw-workbench/resolve-workbench-fullscreen-state.js";
import { setupWorkbenchFullscreen } from "../.agents/scripts/components/shadow-claw-daw-workbench/setup-workbench-fullscreen.js";
import { getSynthSectionsForInstrument } from "../.agents/scripts/components/shadow-claw-daw-synth/get-synth-sections-for-instrument.js";
import { shouldPreserveSynthDom } from "../.agents/scripts/components/shadow-claw-daw-synth/should-preserve-synth-dom.js";
import { computeAdsrSvgPath } from "../.agents/scripts/components/shadow-claw-daw-synth/compute-adsr-svg-path.js";
import { ShadowClawDawSynth } from "../.agents/scripts/components/shadow-claw-daw-synth/shadow-claw-daw-synth.js";
import {
  clampSize,
  computeKeyboardResize,
  getResizeHandleAriaAttributes as getAriaAttributes,
} from "shadow-claw/components/shadow-claw-resize-handle";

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

test("shadow-claw-daw-browser: filters presets, instruments, and FX items by category tab and query", () => {
  const items = [
    { id: "p1", name: "Techno Bass", type: "preset", category: "Bass" },
    { id: "p2", name: "Pop Pluck", type: "preset", category: "Pluck" },
    { id: "d1", name: "Vaporisateur", type: "device", category: "Instrument" },
    { id: "d2", name: "Fold", type: "device", category: "Audio FX" },
    { id: "s1", name: "909 Kick", type: "sample", category: "Drums" },
  ];

  // Tab filter: presets
  const presetsOnly = filterBrowserItems(items, "", "presets");
  assert.equal(presetsOnly.length, 2);
  assert.equal(presetsOnly[0].id, "p1");

  // Tab filter: devices
  const devicesOnly = filterBrowserItems(items, "", "devices");
  assert.equal(devicesOnly.length, 2);

  // Search query filter
  const queryMatch = filterBrowserItems(items, "bass", "all");
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].name, "Techno Bass");
});

test("shadow-claw-daw-browser: exposes Techno-Bass (Groove) Genre Template without duplicate Techno Bass Synth Preset", () => {
  const browserItems = ShadowClawDawBrowser.prototype._getItems.call({
    _activeTab: "presets",
    _conversationFiles: [],
  });

  const synthTechno = browserItems.find(
    (item) =>
      item.id === "preset_techno-bass" ||
      (item.name === "TECHNO BASS" && item.category === "Synth Preset"),
  );
  assert.equal(synthTechno, undefined);

  const genreTechno = browserItems.find(
    (item) => item.id === "genre_techno-bass",
  );
  assert.ok(genreTechno);
  assert.equal(genreTechno.name, "TECHNO-BASS (Groove)");
  assert.equal(genreTechno.category, "Genre Template");
});

test("shadow-claw-daw-timeline: computes timeline bars and beat ticks based on signature", () => {
  const ticks = computeTimelineTicks(2, [4, 4]);
  assert.equal(ticks.length, 8); // 2 bars * 4 quarter beats = 8 ticks
  assert.equal(ticks[0].bar, 1);
  assert.equal(ticks[0].beat, 1);
  assert.equal(ticks[4].bar, 2);
  assert.equal(ticks[4].beat, 1);
});

test("shadow-claw-daw-timeline: calculateClipDragPosition moves and snaps clip to beats with shift-key fine tuning", () => {
  // 400px lane, 16 beats total = 25px per beat
  const laneWidth = 400;
  const totalBeats = 16;

  // Move right +50px = +2 beats from beat 2 -> 4
  const pos1 = calculateClipDragPosition({
    startBeat: 2,
    deltaX: 50,
    laneWidth,
    totalBeats,
  });
  assert.equal(pos1, 4);

  // Move left -25px = -1 beat from beat 2 -> 1
  const pos2 = calculateClipDragPosition({
    startBeat: 2,
    deltaX: -25,
    laneWidth,
    totalBeats,
  });
  assert.equal(pos2, 1);

  // Clamp at beginning (0)
  const pos3 = calculateClipDragPosition({
    startBeat: 2,
    deltaX: -100,
    laneWidth,
    totalBeats,
  });
  assert.equal(pos3, 0);

  // Snap to integer beat without shiftKey (+35px = +1.4 beats from beat 1 -> snaps to 2)
  const pos4 = calculateClipDragPosition({
    startBeat: 1,
    deltaX: 35,
    laneWidth,
    totalBeats,
    shiftKey: false,
  });
  assert.equal(pos4, 2);

  // Free movement between beats when outside magnetic snap threshold
  // deltaX = +13px (+0.52 beat) -> rawBeat = 1.52. Distance to nearest beat (2) is 12px (> 10px)
  const posFree = calculateClipDragPosition({
    startBeat: 1,
    deltaX: 13,
    laneWidth,
    totalBeats,
    snapThresholdPx: 10,
  });
  assert.equal(posFree, 1.52);

  // Magnetic snap to beat when within threshold
  // deltaX = +23px (+0.92 beat) -> rawBeat = 1.92. Distance to beat 2 is 2px (<= 10px)
  const posSnapped = calculateClipDragPosition({
    startBeat: 1,
    deltaX: 23,
    laneWidth,
    totalBeats,
    snapThresholdPx: 10,
  });
  assert.equal(posSnapped, 2);

  // SnapMode "none" / "off" moves freely anywhere even near beat
  const posNoSnap = calculateClipDragPosition({
    startBeat: 1,
    deltaX: 23,
    laneWidth,
    totalBeats,
    snapMode: "none",
  });
  assert.equal(posNoSnap, 1.92);

  // shiftKey bypasses magnetic snap completely
  const posShiftFree = calculateClipDragPosition({
    startBeat: 1,
    deltaX: 23,
    laneWidth,
    totalBeats,
    shiftKey: true,
  });
  assert.equal(posShiftFree, 1.92);
});

test("shadow-claw-daw-timeline: calculateClipResize resizes right duration and trims left start/offset", () => {
  const laneWidth = 400;
  const totalBeats = 16; // 25 px/beat

  // 1. Right edge resize: lengthen duration by 50px (+2 beats)
  const resRight1 = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: 50,
    laneWidth,
    totalBeats,
    edge: "right",
  });
  assert.equal(resRight1.time, 2);
  assert.equal(resRight1.duration, 6);
  assert.equal(resRight1.offset, 0);

  // 2. Right edge resize: shorten duration by 25px (-1 beat)
  const resRight2 = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: -25,
    laneWidth,
    totalBeats,
    edge: "right",
  });
  assert.equal(resRight2.duration, 3);

  // 3. Right edge resize: clamped to min duration (0.25)
  const resRight3 = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: -200,
    laneWidth,
    totalBeats,
    edge: "right",
  });
  assert.equal(resRight3.duration, 0.25);

  // 4. Left edge trim: drag right 25px (+1 beat) -> delays time, shrinks duration, advances offset
  // bpm 120 -> 0.5 sec/beat
  const resLeft1 = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: 25,
    laneWidth,
    totalBeats,
    edge: "left",
    bpm: 120,
  });
  assert.equal(resLeft1.time, 3);
  assert.equal(resLeft1.duration, 3);
  assert.equal(resLeft1.offset, 0.5);

  // 5. Left edge trim: drag left 25px (-1 beat) -> earlier time, larger duration, decrements offset
  const resLeft2 = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 1.0,
    deltaX: -25,
    laneWidth,
    totalBeats,
    edge: "left",
    bpm: 120,
  });
  assert.equal(resLeft2.time, 1);
  assert.equal(resLeft2.duration, 5);
  assert.equal(resLeft2.offset, 0.5);

  // 6. Right edge resize of overlong clip (e.g. 454 beats in an 8-beat timeline)
  // Dragging left by 50px (-1 beat) from the visible right edge (8 beats) should resize to 7 beats
  const resOverlong = calculateClipResize({
    startTime: 0,
    startDuration: 454.13,
    startOffset: 0,
    deltaX: -50,
    laneWidth: 400,
    totalBeats: 8, // 50 px/beat
    edge: "right",
  });
  assert.equal(resOverlong.duration, 7);

  // 7. Right edge resize between beats freely outside magnetic threshold
  // startTime: 2, startDuration: 4, deltaX: 13px (+0.52 beat) -> duration 4.52
  const resRightFree = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    deltaX: 13,
    laneWidth,
    totalBeats,
    edge: "right",
    snapThresholdPx: 10,
  });
  assert.equal(resRightFree.duration, 4.52);

  // 8. Right edge resize within snap threshold snaps end to beat
  // deltaX: 23px (+0.92 beat) -> end 6.92 within 2px of 7 -> duration snaps to 5
  const resRightSnap = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    deltaX: 23,
    laneWidth,
    totalBeats,
    edge: "right",
    snapThresholdPx: 10,
  });
  assert.equal(resRightSnap.duration, 5);

  // 9. Left edge trim between beats freely outside magnetic threshold
  // startTime: 2, startDuration: 4, deltaX: 13px (+0.52 beat) -> time 2.52, dur 3.48, offset 0.26s
  const resLeftFree = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: 13,
    laneWidth,
    totalBeats,
    edge: "left",
    bpm: 120,
    snapThresholdPx: 10,
  });
  assert.equal(resLeftFree.time, 2.52);
  assert.equal(resLeftFree.duration, 3.48);
  assert.equal(resLeftFree.offset, 0.26);

  // 10. Left edge trim within snap threshold snaps start to beat
  // deltaX: 23px (+0.92 beat) -> time 2.92 within 2px of 3 -> time 3, dur 3, offset 0.5s
  const resLeftSnap = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    startOffset: 0,
    deltaX: 23,
    laneWidth,
    totalBeats,
    edge: "left",
    bpm: 120,
    snapThresholdPx: 10,
  });
  assert.equal(resLeftSnap.time, 3);
  assert.equal(resLeftSnap.duration, 3);
  assert.equal(resLeftSnap.offset, 0.5);

  // 11. shiftKey or snapMode: "none" resizes freely anywhere
  const resShiftFree = calculateClipResize({
    startTime: 2,
    startDuration: 4,
    deltaX: 23,
    laneWidth,
    totalBeats,
    edge: "right",
    shiftKey: true,
  });
  assert.equal(resShiftFree.duration, 4.92);
});

test("shadow-claw-daw-timeline: calculateClipKeyboardNudge supports arrow nudging, shift fine tuning, and alt resizing", () => {
  // Move right 1 beat
  const n1 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "ArrowRight",
  });
  assert.deepEqual(n1, { action: "move", time: 5 });

  // Move left 1 beat
  const n2 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "ArrowLeft",
  });
  assert.deepEqual(n2, { action: "move", time: 3 });

  // Fine move right 0.25 beat with Shift
  const n3 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "ArrowRight",
    shiftKey: true,
  });
  assert.deepEqual(n3, { action: "move", time: 4.25 });

  // Alt + ArrowRight: resize duration +1
  const n4 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "ArrowRight",
    altKey: true,
  });
  assert.deepEqual(n4, { action: "resize", duration: 3 });

  // Alt + ArrowLeft: resize duration -1
  const n5 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "ArrowLeft",
    altKey: true,
  });
  assert.deepEqual(n5, { action: "resize", duration: 1 });

  // Alt + ArrowLeft on overlong clip (454 beats, visible 8 beats)
  const nOverlong = calculateClipKeyboardNudge({
    currentBeat: 0,
    currentDuration: 454.13,
    totalBeats: 8,
    key: "ArrowLeft",
    altKey: true,
  });
  assert.deepEqual(nOverlong, { action: "resize", duration: 7 });

  // Home key: jump to start
  const n6 = calculateClipKeyboardNudge({
    currentBeat: 4,
    currentDuration: 2,
    key: "Home",
  });
  assert.deepEqual(n6, { action: "move", time: 0 });
});

test("shadow-claw-daw-timeline: setupClipInteraction binds pointer dragging, edge resizing, and keyboard actions", () => {
  const updates = [];
  let removeCalled = false;
  const classList = new Set();
  const attributes = {};
  const styles = {};
  const listeners = {};

  const leftHandle = {
    closest: (sel) =>
      sel.includes("scdaw-timeline__clip-handle--left") ? leftHandle : null,
  };
  const rightHandle = {
    closest: (sel) =>
      sel.includes("scdaw-timeline__clip-handle--right") ? rightHandle : null,
  };

  const clipEl = {
    classList: {
      add: (cls) => classList.add(cls),
      remove: (cls) => classList.delete(cls),
      contains: (cls) => classList.has(cls),
    },
    setAttribute: (name, val) => {
      attributes[name] = val;
    },
    getAttribute: (name) => attributes[name],
    style: styles,
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
    removeEventListener: (type, fn) => {
      if (listeners[type] === fn) delete listeners[type];
    },
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
    closest: () => null,
  };

  const mockLane = {
    getBoundingClientRect: () => ({ width: 400 }),
  };

  const clip = {
    id: "clip_vocal_1",
    name: "Lead Vocal",
    time: 2,
    duration: 4,
    offset: 0,
  };

  const cleanup = setupClipInteraction({
    clipEl,
    laneEl: mockLane,
    clip,
    trackId: "trk_audio",
    totalBeats: 16,
    bpm: 120,
    onUpdate: (patch) => updates.push(patch),
    onRemove: () => {
      removeCalled = true;
    },
  });

  // Verify listeners were attached
  assert.ok(typeof listeners.pointerdown === "function");
  assert.ok(typeof listeners.pointermove === "function");
  assert.ok(typeof listeners.pointerup === "function");
  assert.ok(typeof listeners.keydown === "function");

  // 1. Drag move (+50px = +2 beats from beat 2 -> 4)
  listeners.pointerdown({ button: 0, clientX: 100, target: clipEl });
  assert.ok(clipEl.classList.contains("scdaw-timeline__clip--dragging"));
  listeners.pointermove({ clientX: 150 });
  assert.equal(clipEl.style.left, "25%"); // 4 / 16 * 100% = 25%
  listeners.pointerup({ clientX: 150 });
  assert.ok(!clipEl.classList.contains("scdaw-timeline__clip--dragging"));
  assert.deepEqual(updates[updates.length - 1], { time: 4 });

  // 2. Right edge resize (+50px = +2 beats duration -> 6 beats)
  listeners.pointerdown({ button: 0, clientX: 100, target: rightHandle });
  assert.ok(clipEl.classList.contains("scdaw-timeline__clip--resizing"));
  listeners.pointermove({ clientX: 150 });
  assert.equal(clipEl.style.width, "37.5%"); // 6 / 16 * 100% = 37.5%
  listeners.pointerup({ clientX: 150 });
  assert.deepEqual(updates[updates.length - 1], { duration: 6 });

  // 3. Left edge trim (+25px = +1 beat delay -> time: 3, duration: 3, offset: 0.5s at 120 BPM)
  listeners.pointerdown({ button: 0, clientX: 100, target: leftHandle });
  assert.ok(clipEl.classList.contains("scdaw-timeline__clip--resizing"));
  listeners.pointermove({ clientX: 125 });
  listeners.pointerup({ clientX: 125 });
  assert.deepEqual(updates[updates.length - 1], {
    time: 3,
    duration: 3,
    offset: 0.5,
  });

  // 4. Keyboard ArrowRight nudges position (+1 beat -> 3)
  listeners.keydown({ key: "ArrowRight", target: clipEl });
  assert.deepEqual(updates[updates.length - 1], { time: 3 });

  // 5. Keyboard Alt+ArrowRight resizes duration (+1 beat -> 5)
  listeners.keydown({ key: "ArrowRight", altKey: true, target: clipEl });
  assert.deepEqual(updates[updates.length - 1], { duration: 5 });

  // 6. Keyboard Delete triggers onRemove
  listeners.keydown({ key: "Delete", target: clipEl });
  assert.equal(removeCalled, true);

  cleanup();
  assert.equal(Object.keys(listeners).length, 0);
});

test("shadow-claw-daw-timeline: calculateTrackReorderIndex and setupTrackReorderInteraction support touch drag, keyboard arrows, and boundary clamping", () => {
  // 1. calculateTrackReorderIndex math
  // rowHeight = 48, totalTracks = 4
  // Downward drag by 55px -> moves down 1 row
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 0,
      deltaY: 55,
      rowHeight: 48,
      totalTracks: 4,
    }),
    1,
  );
  // Downward drag by 110px -> moves down 2 rows
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 0,
      deltaY: 110,
      rowHeight: 48,
      totalTracks: 4,
    }),
    2,
  );
  // Clamped at top (0)
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 1,
      deltaY: -150,
      rowHeight: 48,
      totalTracks: 4,
    }),
    0,
  );
  // Clamped at bottom (3)
  assert.equal(
    calculateTrackReorderIndex({
      currentIndex: 2,
      deltaY: 200,
      rowHeight: 48,
      totalTracks: 4,
    }),
    3,
  );

  // 2. setupTrackReorderInteraction event bindings
  const listeners = {};
  const classList = new Set();
  const handleEl = {
    addEventListener: (t, fn) => {
      listeners[t] = fn;
    },
    removeEventListener: (t, fn) => {
      if (listeners[t] === fn) delete listeners[t];
    },
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
  };
  const rowEl = {
    classList: {
      add: (c) => classList.add(c),
      remove: (c) => classList.delete(c),
      contains: (c) => classList.has(c),
    },
    getBoundingClientRect: () => ({ height: 48, top: 100 }),
  };

  const reorders = [];
  const cleanup = setupTrackReorderInteraction({
    handleEl,
    trackRowEl: rowEl,
    trackId: "trk_drums",
    index: 1,
    totalTracks: 3,
    rowHeight: 48,
    onReorder: (targetIdx) => reorders.push(targetIdx),
  });

  assert.ok(listeners.pointerdown);
  assert.ok(listeners.keydown);

  // Pointer down & drag down 60px -> releases on targetIndex 2
  listeners.pointerdown({ button: 0, clientY: 100, pointerId: 1 });
  assert.ok(rowEl.classList.contains("scdaw-timeline__track--reordering"));
  listeners.pointermove({ clientY: 160 });
  listeners.pointerup({ clientY: 160, pointerId: 1 });
  assert.equal(
    rowEl.classList.contains("scdaw-timeline__track--reordering"),
    false,
  );
  assert.deepEqual(reorders, [2]);

  // Keyboard ArrowUp -> nudges to index 0
  listeners.keydown({ key: "ArrowUp" });
  assert.deepEqual(reorders, [2, 0]);

  // Keyboard ArrowDown -> nudges to index 2
  listeners.keydown({ key: "ArrowDown" });
  assert.deepEqual(reorders, [2, 0, 2]);

  cleanup();
  assert.equal(Object.keys(listeners).length, 0);
});

test("shadow-claw-daw-editor: maps MIDI pitch to piano roll row and back", () => {
  // C4 = 60
  const rowC4 = pitchToPianoRollRow(60);
  assert.equal(pianoRollRowToPitch(rowC4), 60);

  // C2 = 36
  const rowC2 = pitchToPianoRollRow(36);
  assert.equal(pianoRollRowToPitch(rowC2), 36);
  assert.ok(
    rowC4 < rowC2,
    "higher pitch should have smaller row index (higher visually on piano roll)",
  );
});

test("shadow-claw-daw-editor: computeCellActiveMap accurately indexes active notes by pitch and step", () => {
  const notes = [
    { pitch: 36, position: 0, duration: 480, velocity: 0.8 },
    { pitch: 40, position: 960, duration: 480, velocity: 0.8 }, // step 4 (960 PPQN)
  ];
  const activeMap = computeCellActiveMap(notes);
  assert.equal(activeMap.has("36:0"), true);
  assert.equal(activeMap.has("40:4"), true);
  assert.equal(activeMap.has("36:1"), false);
  assert.equal(activeMap.has("60:0"), false);
});

test("shadow-claw-daw-editor: shouldPreserveEditorDom prevents tearing down DOM and resetting scroll on note edits", () => {
  // Same track, same step count, skeleton already rendered -> preserve DOM (in-place update)
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_bass",
      renderedSteps: 16,
      targetSteps: 16,
      hasSkeleton: true,
    }),
    true,
  );

  // Different track -> full re-render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_lead",
      renderedSteps: 16,
      targetSteps: 16,
      hasSkeleton: true,
    }),
    false,
  );

  // Different step count (e.g. project resized) -> full re-render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_bass",
      renderedSteps: 16,
      targetSteps: 32,
      hasSkeleton: true,
    }),
    false,
  );

  // No skeleton yet -> full render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: null,
      targetTrackId: "trk_bass",
      renderedSteps: null,
      targetSteps: 16,
      hasSkeleton: false,
    }),
    false,
  );
});

test("shadow-claw-daw-editor: resolveEditorScrollPosition preserves scroll position and centers track notes on first view", () => {
  // Existing scroll position is strictly preserved
  assert.equal(
    resolveEditorScrollPosition({
      currentScrollTop: 420,
      notes: [{ pitch: 36, position: 0 }],
      rowHeight: 22,
      viewportHeight: 340,
    }),
    420,
  );

  // If no current scroll (initial load) and track has notes at pitch 36 (C2)
  const initialScroll = resolveEditorScrollPosition({
    currentScrollTop: null,
    notes: [{ pitch: 36, position: 0 }],
    rowHeight: 22,
    viewportHeight: 340,
  });
  assert.ok(
    initialScroll > 400,
    "initial scroll should center around bass note range, not 0",
  );
});

test("shadow-claw-daw-devices: constructs device chain for track (MIDI FX -> Instrument -> Audio FX)", () => {
  const track = {
    id: "trk_1",
    name: "Lead",
    kind: "synth",
    midiFx: [{ type: "arpeggio", mode: "up" }],
    params: { waveform: "sawtooth", cutoff: 1500 },
    fx: [{ type: "delay", wet: 0.3 }],
  };

  const chain = getDeviceChainForTrack(track);
  assert.equal(chain.length, 3);
  assert.equal(chain[0].role, "midi-fx");
  assert.equal(chain[0].type, "arpeggio");
  assert.equal(chain[1].role, "instrument");
  assert.equal(chain[1].type, "synth");
  assert.equal(chain[2].role, "audio-fx");
  assert.equal(chain[2].type, "delay");
});

test("shadow-claw-daw-devices: shouldPreserveDevicesDom determines when device rack DOM should be updated in-place vs re-rendered", () => {
  const chainA = [
    { role: "instrument", type: "808", params: { decay: 1.2, drive: 0.3 } },
    { role: "audio-fx", type: "delay", params: { id: "fx1", feedback: 0.3 } },
  ];
  const chainB = [
    { role: "instrument", type: "808", params: { decay: 1.5, drive: 0.5 } },
    { role: "audio-fx", type: "delay", params: { id: "fx1", feedback: 0.4 } },
  ];

  // Identical device roles/types and same track with container -> preserve DOM
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_drums",
      renderedChain: chainA,
      targetChain: chainB,
      hasContainer: true,
    }),
    true,
  );

  // Missing container element in shadowRoot -> re-render needed
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_drums",
      renderedChain: chainA,
      targetChain: chainB,
      hasContainer: false,
    }),
    false,
  );

  // Different selected track ID -> re-render needed
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_bass",
      renderedChain: chainA,
      targetChain: chainB,
      hasContainer: true,
    }),
    false,
  );

  // Different device count (e.g. added an FX) -> re-render needed
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_drums",
      renderedChain: chainA,
      targetChain: [
        ...chainB,
        { role: "audio-fx", type: "reverb", params: { id: "fx2" } },
      ],
      hasContainer: true,
    }),
    false,
  );

  // Different device type (e.g. instrument changed from 808 to cubed) -> re-render needed
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_drums",
      renderedChain: chainA,
      targetChain: [
        { role: "instrument", type: "cubed", params: {} },
        chainB[1],
      ],
      hasContainer: true,
    }),
    false,
  );

  // Different FX ID (different instance) -> re-render needed
  assert.equal(
    shouldPreserveDevicesDom({
      renderedTrackId: "trk_drums",
      targetTrackId: "trk_drums",
      renderedChain: chainA,
      targetChain: [
        chainB[0],
        { role: "audio-fx", type: "delay", params: { id: "fx_other" } },
      ],
      hasContainer: true,
    }),
    false,
  );
});

test("shadow-claw-daw-devices: in-place DOM sync preserves active knob dragging without destroying DOM or resetting values", () => {
  // Simulate active device rack DOM with knobs
  const knobDecay = {
    dataset: { param: "decay" },
    value: 1.85,
    _isDragging: true, // User is currently dragging this dial
  };
  const knobGlide = {
    dataset: { param: "glide" },
    value: 120,
    _isDragging: false,
  };

  const mockCard = {
    querySelectorAll: (sel) => {
      if (sel === "shadow-claw-daw-knob") return [knobDecay, knobGlide];
      return [];
    },
  };

  const mockHeaderStrong = { textContent: "Drums" };

  const element = new ShadowClawDawDevices();
  element.shadowRoot = {
    querySelector: (sel) => {
      if (sel === ".scdaw-devices__header strong") return mockHeaderStrong;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === ".scdaw-devices__card") return [mockCard];
      return [];
    },
  };

  const track = {
    id: "trk_drums",
    name: "808 Kit",
    params: { decay: 2.5, glide: 240 },
  };
  const chain = [
    {
      role: "instrument",
      type: "808",
      params: track.params,
    },
  ];

  // Execute in-place sync
  element._syncDevices(track, chain);

  // Track name updated
  assert.equal(mockHeaderStrong.textContent, "808 Kit");

  // Actively dragged knob was NOT overwritten by external sync
  assert.equal(knobDecay.value, 1.85);

  // Inactive knob was updated to latest track parameter
  assert.equal(knobGlide.value, 240);
});

test("shadow-claw-daw-devices: omits instrument card when track.instrument is 'none'", () => {
  const track = {
    id: "trk_1",
    name: "Lead",
    kind: "synth",
    instrument: "none",
    midiFx: [{ id: "mfx_1", type: "arpeggio" }],
    fx: [{ id: "fx_1", type: "fold" }],
  };

  const chain = getDeviceChainForTrack(track);
  assert.equal(chain.length, 2);
  assert.equal(chain[0].role, "midi-fx");
  assert.equal(chain[1].role, "audio-fx");
});

test("shadow-claw-daw-devices: renders '✕' remove button on each device card and dispatches removal commands", () => {
  const track = {
    id: "trk_drums",
    name: "Drums",
    kind: "drums",
    instrument: "neon",
    midiFx: [{ id: "mfx_1", type: "zeitgeist" }],
    fx: [{ id: "fx_1", type: "fold" }],
  };

  const origGetProject = scdaw.getProject;
  const origSendCommand = scdaw.sendCommand;
  const commands = [];
  scdaw.getProject = () => ({ tracks: [track] });
  scdaw.sendCommand = (name, params) => {
    commands.push({ name, params });
  };

  try {
    const removeButtons = [
      {
        dataset: { role: "midi-fx", type: "zeitgeist", id: "mfx_1" },
        listeners: {},
        addEventListener(ev, fn) {
          this.listeners[ev] = fn;
        },
      },
      {
        dataset: { role: "instrument", type: "neon", id: "" },
        listeners: {},
        addEventListener(ev, fn) {
          this.listeners[ev] = fn;
        },
      },
      {
        dataset: { role: "audio-fx", type: "fold", id: "fx_1" },
        listeners: {},
        addEventListener(ev, fn) {
          this.listeners[ev] = fn;
        },
      },
    ];

    const element = new ShadowClawDawDevices();
    element._selectedTrackId = "trk_drums";
    element.shadowRoot = {
      innerHTML: "",
      querySelectorAll(sel) {
        if (sel === ".scdaw-devices__remove-btn") return removeButtons;
        return [];
      },
      getElementById() {
        return null;
      },
    };

    element.render();

    assert.ok(
      element.shadowRoot.innerHTML.includes("scdaw-devices__remove-btn"),
      "Rendered HTML should include remove button class",
    );
    assert.ok(
      element.shadowRoot.innerHTML.includes("✕"),
      "Rendered HTML should include '✕' remove indicator",
    );

    removeButtons[0].listeners.click();
    removeButtons[1].listeners.click();
    removeButtons[2].listeners.click();

    assert.deepEqual(commands, [
      {
        name: "manage_fx",
        params: {
          action: "remove",
          trackId: "trk_drums",
          fxType: "zeitgeist",
          fxId: "mfx_1",
        },
      },
      {
        name: "set_instrument",
        params: {
          trackId: "trk_drums",
          instrument: "none",
        },
      },
      {
        name: "manage_fx",
        params: {
          action: "remove",
          trackId: "trk_drums",
          fxType: "fold",
          fxId: "fx_1",
        },
      },
    ]);
  } finally {
    scdaw.getProject = origGetProject;
    scdaw.sendCommand = origSendCommand;
  }
});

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

test("shadow-claw-daw-transport: formats musical position string", () => {
  assert.equal(formatPosition(1, 1, 0), "001 : 1 : 1");
  assert.equal(formatPosition(2, 3, 2), "002 : 3 : 3");
});

test("shadow-claw-daw-transport: calculateTransportWheelValue adjusts BPM and Swing with clamping and shiftKey support", () => {
  // BPM adjustments (min: 40, max: 240, step: 1, shiftMultiplier: 5)
  // 1. Wheel up increases BPM by 1
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 120,
      deltaY: -100,
      min: 40,
      max: 240,
      step: 1,
    }),
    121,
  );
  // 2. Wheel down decreases BPM by 1
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 120,
      deltaY: 100,
      min: 40,
      max: 240,
      step: 1,
    }),
    119,
  );
  // 3. Shift key wheel up increases BPM by 5 (shiftMultiplier = 5)
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 120,
      deltaY: -100,
      min: 40,
      max: 240,
      step: 1,
      shiftKey: true,
      shiftMultiplier: 5,
    }),
    125,
  );
  // 4. Shift key wheel down decreases BPM by 5
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 120,
      deltaY: 100,
      min: 40,
      max: 240,
      step: 1,
      shiftKey: true,
      shiftMultiplier: 5,
    }),
    115,
  );
  // 5. Clamps to maximum (240)
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 239,
      deltaY: -100,
      min: 40,
      max: 240,
      step: 1,
      shiftKey: true,
      shiftMultiplier: 5,
    }),
    240,
  );
  // 6. Clamps to minimum (40)
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 42,
      deltaY: 100,
      min: 40,
      max: 240,
      step: 1,
      shiftKey: true,
      shiftMultiplier: 5,
    }),
    40,
  );
  // 7. Swing adjustments (min: 0, max: 50, step: 1, shiftMultiplier: 5)
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 20,
      deltaY: -100,
      min: 0,
      max: 50,
      step: 1,
    }),
    21,
  );
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 20,
      deltaY: 100,
      min: 0,
      max: 50,
      step: 1,
      shiftKey: true,
    }),
    15,
  );
  // 8. Zero delta returns clamped value
  assert.equal(
    calculateTransportWheelValue({
      currentValue: 120,
      deltaY: 0,
      min: 40,
      max: 240,
    }),
    120,
  );
});

test("shadow-claw-daw-transport: setupTransportWheelControls binds non-passive wheel events, prevents scroll, and dispatches updates", () => {
  const bpmEvents = [];
  const swingEvents = [];

  const createMockInput = (initialValue, min, max) => {
    const listeners = {};
    return {
      value: String(initialValue),
      min: String(min),
      max: String(max),
      addEventListener: (type, cb, opts) => {
        listeners[type] = { cb, opts };
      },
      listeners,
    };
  };

  const mockBpm = createMockInput(120, 40, 240);
  const mockSwing = createMockInput(20, 0, 50);

  setupTransportWheelControls({
    bpmInput: mockBpm,
    swingInput: mockSwing,
    onBpmChange: (bpm) => bpmEvents.push(bpm),
    onSwingChange: (swing) => swingEvents.push(swing),
  });

  // Verify non-passive wheel listeners are registered (to allow preventDefault)
  assert.equal(mockBpm.listeners.wheel.opts?.passive, false);
  assert.equal(mockSwing.listeners.wheel.opts?.passive, false);

  // Wheel up on BPM
  let prevented = false;
  mockBpm.listeners.wheel.cb({
    deltaY: -100,
    shiftKey: false,
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.equal(mockBpm.value, "121");
  assert.deepEqual(bpmEvents, [121]);

  // Wheel down on Swing with shift key
  prevented = false;
  mockSwing.listeners.wheel.cb({
    deltaY: 100,
    shiftKey: true,
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.equal(mockSwing.value, "15");
  assert.deepEqual(swingEvents, [15]);
});

test("shadow-claw-daw-transport: calculateBpmDragValue adjusts BPM with upward increase, downward decrease, clamping, and shift fine-tuning", () => {
  // 1. Dragging UP (currentY < startY) increases BPM
  // startY = 100, currentY = 80 (deltaY = +20) -> with pixelsPerUnit = 2, increases by +10 BPM
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 80,
      startValue: 120,
      min: 40,
      max: 240,
      pixelsPerUnit: 2,
    }),
    130,
  );

  // 2. Dragging DOWN (currentY > startY) decreases BPM
  // startY = 100, currentY = 130 (deltaY = -30) -> with pixelsPerUnit = 2, decreases by -15 BPM
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 130,
      startValue: 120,
      min: 40,
      max: 240,
      pixelsPerUnit: 2,
    }),
    105,
  );

  // 3. Shift key fine-tuning (rate scaled by 0.2, so 10px per 1 BPM)
  // deltaY = +20 with shiftKey -> +2 BPM
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 80,
      startValue: 120,
      min: 40,
      max: 240,
      pixelsPerUnit: 2,
      shiftKey: true,
      shiftMultiplier: 0.2,
    }),
    122,
  );

  // 4. Clamps to max 240
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: -500,
      startValue: 120,
      min: 40,
      max: 240,
      pixelsPerUnit: 2,
    }),
    240,
  );

  // 5. Clamps to min 40
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 500,
      startValue: 120,
      min: 40,
      max: 240,
      pixelsPerUnit: 2,
    }),
    40,
  );

  // 6. Zero or equal coordinates preserve startValue
  assert.equal(
    calculateBpmDragValue({
      startY: 100,
      currentY: 100,
      startValue: 128,
    }),
    128,
  );
});

test("shadow-claw-daw-transport: setupBpmDragControl binds touch/pointer drag events, captures pointer, and dispatches updates", () => {
  const bpmChanges = [];
  const capturedEvents = [];

  const mockInput = {
    value: "120",
    min: "40",
    max: "240",
    focused: false,
    selected: false,
    blurred: false,
    focus() {
      this.focused = true;
    },
    select() {
      this.selected = true;
    },
    blur() {
      this.blurred = true;
    },
  };

  const listeners = {};
  const mockTarget = {
    setPointerCapture(id) {
      capturedEvents.push(`capture-${id}`);
    },
    releasePointerCapture(id) {
      capturedEvents.push(`release-${id}`);
    },
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
    removeEventListener(type) {
      delete listeners[type];
    },
  };

  setupBpmDragControl({
    bpmInput: mockInput,
    bpmContainer: mockTarget,
    onBpmChange: (bpm) => bpmChanges.push(bpm),
    pixelsPerUnit: 2,
  });

  // Verify listeners attached
  assert.equal(typeof listeners.pointerdown, "function");
  assert.equal(typeof listeners.pointermove, "function");
  assert.equal(typeof listeners.pointerup, "function");
  assert.equal(typeof listeners.pointercancel, "function");

  // 1. Touch/pointerdown captures pointer
  listeners.pointerdown({
    pointerId: 7,
    clientY: 200,
  });
  assert.ok(capturedEvents.includes("capture-7"));

  // 2. Drag UP 30px (clientY: 200 -> 170) -> +15 BPM -> 135 BPM
  let prevented = false;
  listeners.pointermove({
    pointerId: 7,
    clientY: 170,
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.equal(mockInput.value, "135");
  assert.deepEqual(bpmChanges, [135]);

  // 3. Pointerup finishes drag, releases pointer capture, and blurs input
  prevented = false;
  listeners.pointerup({
    pointerId: 7,
    preventDefault: () => {
      prevented = true;
    },
  });
  assert.equal(prevented, true);
  assert.ok(capturedEvents.includes("release-7"));
  assert.equal(mockInput.blurred, true);

  // 4. Tap/click without dragging (deltaY < 2) triggers focus & select for text editing
  mockInput.focused = false;
  mockInput.selected = false;
  mockInput.blurred = false;
  listeners.pointerdown({
    pointerId: 8,
    clientY: 200,
  });
  listeners.pointerup({
    pointerId: 8,
  });
  assert.equal(mockInput.focused, true);
  assert.equal(mockInput.selected, true);
});

test("shadow-claw-daw-transport: shouldPromptRecordOptions identifies overlapping clips at current playhead", () => {
  const synthTrack = { kind: "synth", name: "Lead", notes: [] };
  assert.equal(
    shouldPromptRecordOptions({ targetTrack: synthTrack, currentBeat: 0 }),
    false,
  );

  const emptyAudioTrack = { kind: "audio", name: "Vocals", audioClips: [] };
  assert.equal(
    shouldPromptRecordOptions({ targetTrack: emptyAudioTrack, currentBeat: 0 }),
    false,
  );

  const audioTrackWithClip = {
    kind: "audio",
    name: "Vocals",
    audioClips: [{ id: "c1", name: "Take 1", time: 0, duration: 4 }],
  };

  // Beat 0 overlaps (0 <= 0 < 4)
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: audioTrackWithClip,
      currentBeat: 0,
    }),
    true,
  );

  // Beat 2 overlaps (0 <= 2 < 4)
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: audioTrackWithClip,
      currentBeat: 2,
    }),
    true,
  );

  // Beat 4 does not overlap (clip ends at 4)
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: audioTrackWithClip,
      currentBeat: 4,
    }),
    false,
  );

  // Beat 8 does not overlap
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: audioTrackWithClip,
      currentBeat: 8,
    }),
    false,
  );
});

test("shadow-claw-daw-transport: Audio Recording Options dialog strictly follows ShadowClaw theme tokens and avoids slate-blue/hardcoded colors", async () => {
  const transportContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js",
      import.meta.url,
    ),
    "utf-8",
  );

  // Must not have hardcoded Tailwind slate-blue colors (#1e293b, #334155, #f8fafc)
  assert.doesNotMatch(
    transportContent,
    /#1e293b/i,
    "shadow-claw-daw-transport must not use hardcoded slate-800 (#1e293b)",
  );
  assert.doesNotMatch(
    transportContent,
    /#334155/i,
    "shadow-claw-daw-transport must not use hardcoded slate-700 (#334155)",
  );
  assert.doesNotMatch(
    transportContent,
    /#f8fafc/i,
    "shadow-claw-daw-transport must not use hardcoded slate-50 (#f8fafc)",
  );

  // Must not use ungrounded --scdaw- variables instead of theme tokens
  assert.doesNotMatch(
    transportContent,
    /--scdaw-surface/i,
    "shadow-claw-daw-transport must not use non-existent --scdaw-surface variable",
  );
  assert.doesNotMatch(
    transportContent,
    /--scdaw-border/i,
    "shadow-claw-daw-transport must not use non-existent --scdaw-border variable",
  );
  assert.doesNotMatch(
    transportContent,
    /--scdaw-text\b/i,
    "shadow-claw-daw-transport must not use non-existent --scdaw-text variable",
  );

  // Must use proper ShadowClaw theme variables for dialog surface and borders
  assert.match(
    transportContent,
    /var\(--bg-card/i,
    "dialog modal must use var(--bg-card)",
  );
  assert.match(
    transportContent,
    /var\(--border/i,
    "dialog modal must use var(--border)",
  );
  assert.match(
    transportContent,
    /var\(--shadow-claw-text-primary/i,
    "dialog modal must use var(--shadow-claw-text-primary)",
  );
  assert.match(
    transportContent,
    /\.scdaw-dialog__btn[\s\S]*?var\(--bg-elevated/i,
    "dialog option buttons must use var(--bg-elevated)",
  );
  assert.match(
    transportContent,
    /\.scdaw-dialog__btn\.btn-primary[\s\S]*?var\(--accent/i,
    "dialog primary button must use var(--accent)",
  );
});

test("shadow-claw-daw-status-bar: formats audio telemetry, project summary, and bounce status", () => {
  const status = formatTelemetryStatus(
    { audio: "running", lastBounce: { durationSec: 4.0, peakDb: -1.2 } },
    { name: "Techno Groove", bpm: 130, tracks: [1, 2, 3] },
  );
  assert.equal(status.audioText, "Audio: running");
  assert.equal(status.audioStatus, "running");
  assert.equal(status.projectSummary, "Techno Groove · 130 BPM · 3 Tracks");
  assert.equal(status.bounceSummary, "Bounce: 4.0s (-1.2 dB)");
});

test("shadow-claw-daw-workbench: resolveWorkbenchFullscreenState accurately determines ARIA attributes and button state", () => {
  // Not fullscreen
  const off = resolveWorkbenchFullscreenState(false);
  assert.equal(off.isFullscreen, false);
  assert.equal(off.ariaPressed, "false");
  assert.equal(off.ariaLabel, "Enter full screen mode");
  assert.equal(off.btnText, "Full Screen");
  assert.equal(off.btnIcon, "⛶");
  assert.equal(off.btnClass.includes("btn-primary"), false);
  assert.equal(off.hostClass, "");

  // Fullscreen active
  const on = resolveWorkbenchFullscreenState(true);
  assert.equal(on.isFullscreen, true);
  assert.equal(on.ariaPressed, "true");
  assert.equal(on.ariaLabel, "Exit full screen mode");
  assert.equal(on.btnText, "Exit Full Screen");
  assert.equal(on.btnIcon, "✕");
  assert.equal(on.btnClass.includes("btn-primary"), true);
  assert.equal(on.hostClass, "scdaw-workbench--fullscreen");
});

test("shadow-claw-daw-workbench: setupWorkbenchFullscreen manages toggle, Escape key, fullscreenchange, and ARIA updates", () => {
  const workbenchClassList = new Set();
  const pageClassList = new Set();
  const btnAttrs = {};
  const btnClassList = new Set();
  let iconText = "";
  let labelText = "";

  const workbenchEl = {
    classList: {
      add: (c) => workbenchClassList.add(c),
      remove: (c) => workbenchClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (workbenchClassList.has(c)) workbenchClassList.delete(c);
          else workbenchClassList.add(c);
        } else if (force) workbenchClassList.add(c);
        else workbenchClassList.delete(c);
        return workbenchClassList.has(c);
      },
      contains: (c) => workbenchClassList.has(c),
    },
    requestFullscreen: async () => {},
  };

  const pageEl = {
    classList: {
      add: (c) => pageClassList.add(c),
      remove: (c) => pageClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (pageClassList.has(c)) pageClassList.delete(c);
          else pageClassList.add(c);
        } else if (force) pageClassList.add(c);
        else pageClassList.delete(c);
        return pageClassList.has(c);
      },
      contains: (c) => pageClassList.has(c),
    },
    requestFullscreen: async () => {},
  };

  const iconEl = {
    set textContent(v) {
      iconText = v;
    },
    get textContent() {
      return iconText;
    },
  };
  const labelEl = {
    set textContent(v) {
      labelText = v;
    },
    get textContent() {
      return labelText;
    },
  };

  const fullscreenBtn = {
    setAttribute: (k, v) => {
      btnAttrs[k] = String(v);
    },
    getAttribute: (k) => btnAttrs[k],
    title: "",
    classList: {
      add: (c) => btnClassList.add(c),
      remove: (c) => btnClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (btnClassList.has(c)) btnClassList.delete(c);
          else btnClassList.add(c);
        } else if (force) btnClassList.add(c);
        else btnClassList.delete(c);
        return btnClassList.has(c);
      },
      contains: (c) => btnClassList.has(c),
    },
    querySelector: (sel) => {
      if (sel.includes("icon")) return iconEl;
      if (sel.includes("label")) return labelEl;
      return null;
    },
  };

  const windowListeners = {};
  const docListeners = {};
  const mockWindow = {
    addEventListener: (t, fn) => {
      windowListeners[t] = fn;
    },
    removeEventListener: (t, fn) => {
      if (windowListeners[t] === fn) delete windowListeners[t];
    },
  };
  const mockDoc = {
    fullscreenElement: null,
    addEventListener: (t, fn) => {
      docListeners[t] = fn;
    },
    removeEventListener: (t, fn) => {
      if (docListeners[t] === fn) delete docListeners[t];
    },
    exitFullscreen: async () => {},
  };

  let currentState = false;
  const controller = setupWorkbenchFullscreen({
    workbenchEl,
    fullscreenBtn,
    pageEl,
    windowObj: mockWindow,
    documentObj: mockDoc,
    onStateChange: (active) => {
      currentState = active;
    },
  });

  assert.equal(currentState, false);
  assert.equal(btnAttrs["aria-pressed"], "false");
  assert.equal(btnAttrs["aria-label"], "Enter full screen mode");

  // 1. Toggle ON
  controller.toggle();
  assert.equal(currentState, true);
  assert.equal(workbenchClassList.has("scdaw-workbench--fullscreen"), true);
  assert.equal(pageClassList.has("scdaw-workbench-page--fullscreen"), true);
  assert.equal(btnAttrs["aria-pressed"], "true");
  assert.equal(btnAttrs["aria-label"], "Exit full screen mode");
  assert.equal(iconText, "✕");
  assert.equal(labelText, "Exit Full Screen");

  // 2. Escape key triggers exit
  windowListeners.keydown({ key: "Escape", preventDefault: () => {} });
  assert.equal(currentState, false);
  assert.equal(workbenchClassList.has("scdaw-workbench--fullscreen"), false);
  assert.equal(pageClassList.has("scdaw-workbench-page--fullscreen"), false);
  assert.equal(btnAttrs["aria-pressed"], "false");
  assert.equal(iconText, "⛶");
  assert.equal(labelText, "Full Screen");

  // 3. Document native fullscreenchange activates fullscreen
  mockDoc.fullscreenElement = pageEl;
  docListeners.fullscreenchange();
  assert.equal(currentState, true);
  assert.equal(btnAttrs["aria-pressed"], "true");

  // Document native fullscreenchange deactivated
  mockDoc.fullscreenElement = null;
  docListeners.fullscreenchange();
  assert.equal(currentState, false);
  assert.equal(btnAttrs["aria-pressed"], "false");

  controller.dispose();
  assert.equal(Object.keys(windowListeners).length, 0);
  assert.equal(Object.keys(docListeners).length, 0);
});

test("shadow-claw-daw-workbench: resolves grid docking columns according to panel visibility", () => {
  const allOpen = resolveWorkbenchPanels(true, true, "piano-roll");
  assert.equal(allOpen.gridColumns, "240px 1fr 280px");
  assert.equal(allOpen.editorMode, "piano-roll");

  const noBrowser = resolveWorkbenchPanels(false, true, "step-sequencer");
  assert.equal(noBrowser.gridColumns, "1fr 280px");
  assert.equal(noBrowser.editorMode, "step-sequencer");

  const noMixer = resolveWorkbenchPanels(true, false, "piano-roll");
  assert.equal(noMixer.gridColumns, "240px 1fr");

  const centerOnly = resolveWorkbenchPanels(false, false, "piano-roll");
  assert.equal(centerOnly.gridColumns, "1fr");
});

test("shadow-claw-daw-resize-handle & responsive workbench: handles mobile-first container query adaptations", () => {
  // Mobile layout (< 640px)
  const mobileLayout = resolveWorkbenchResponsiveLayout({
    containerWidth: 400,
    viewMode: "studio",
    showBrowser: true,
    showMixer: true,
  });
  assert.equal(mobileLayout.isMobile, true);
  assert.equal(mobileLayout.gridTemplateColumns, "1fr");

  // Piano roll full width focus mode
  const pianoFull = resolveWorkbenchResponsiveLayout({
    containerWidth: 1200,
    viewMode: "piano-roll-full",
  });
  assert.equal(pianoFull.isFullWidth, true);
  assert.equal(pianoFull.activeFocus, "piano-roll");
  assert.equal(pianoFull.gridTemplateColumns, "1fr");

  // Clamp resize values
  assert.equal(clampSize(100, 150, 400), 150);
  assert.equal(clampSize(500, 150, 400), 400);

  // Keyboard navigation
  assert.equal(computeKeyboardResize("ArrowRight", false, 240, 150, 400), 250);
  assert.equal(computeKeyboardResize("ArrowLeft", true, 240, 150, 400), 190);

  // WCAG separator ARIA attributes
  const aria = getAriaAttributes("vertical", 240, 150, 400, "Resize Browser");
  assert.equal(aria.role, "separator");
  assert.equal(aria["aria-orientation"], "vertical");
  assert.equal(aria["aria-valuenow"], "240");
});

test("scdaw-styles & shadow-claw-daw-workbench: toolbar buttons enforce uniform height and line-height across icons and text", async () => {
  assert.match(SHARED_STYLES, /line-height:\s*1/);

  const workbenchContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
      import.meta.url,
    ),
    "utf-8",
  );
  assert.match(workbenchContent, /\.scdaw-workbench__toolbar \.btn/);
  assert.match(workbenchContent, /height:\s*30px/);
  assert.match(workbenchContent, /min-height:\s*30px/);
});

test("shadow-claw-daw-workbench: replaces native confirm() with accessible <shadow-claw-dialog> modal and scroll containment", async () => {
  const workbenchContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
      import.meta.url,
    ),
    "utf-8",
  );

  // Uses <shadow-claw-dialog> instead of native confirm()
  assert.match(workbenchContent, /<shadow-claw-dialog/);
  assert.doesNotMatch(
    workbenchContent,
    /["']new-btn["'][^}]+if\s*\(\s*confirm\s*\(/,
    "new-btn should not call native confirm() directly",
  );
  assert.doesNotMatch(
    workbenchContent,
    /["']reset-btn["'][^}]+if\s*\(\s*confirm\s*\(/,
    "reset-btn should not call native confirm() directly",
  );
  assert.match(workbenchContent, /confirmDialog\s*\(/);

  // Modern scroll containment & backdrop styles
  assert.match(
    workbenchContent,
    /dialog:modal\s*\{[^}]*overscroll-behavior:\s*contain/,
  );
  assert.match(
    workbenchContent,
    /dialog::backdrop\s*\{[^}]*overscroll-behavior:\s*contain/,
  );
  assert.match(
    workbenchContent,
    /dialog::backdrop\s*\{[^}]*overflow:\s*hidden/,
  );

  // Safe action autofocus
  assert.match(workbenchContent, /<button[^>]+value="cancel"[^>]+autofocus/);

  // Imports standalone shadow-claw-dialog component from /lib/
  assert.match(
    workbenchContent,
    /import\s+["']shadow-claw\/components\/shadow-claw-dialog["']/,
  );
});

test("shadow-claw-daw-workbench: Save/Export and Open/Import dialogs adhere to WCAG and ARIA best practices", async () => {
  const workbenchContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
      import.meta.url,
    ),
    "utf-8",
  );

  // Toolbar action buttons exist with accessible titles
  assert.match(
    workbenchContent,
    /id=["']import-btn["'][^>]+title=["'][^"']+["']/,
  );
  assert.match(
    workbenchContent,
    /id=["']export-btn["'][^>]+title=["'][^"']+["']/,
  );

  // Hidden file input has appropriate accept types and aria-hidden
  assert.match(
    workbenchContent,
    /<input[^>]+type=["']file["'][^>]+id=["']import-file-input["'][^>]+accept=["'][^"']*scdaw\.json[^"']*["']/,
  );

  // Export modal dialog exists with accessible form controls and labels
  assert.match(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']export-modal["']/,
  );
  assert.match(workbenchContent, /<label[^>]+for=["']export-format-select["']/);
  assert.match(workbenchContent, /<select[^>]+id=["']export-format-select["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-bitdepth["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-loops["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-tap-select["']/);

  // Export and Import dialogs must not use hardcoded slate-blue colors (#1e293b, #0f172a, #334155)
  assert.doesNotMatch(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']export-modal["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-modal must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']import-modal["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "import-modal must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /id=["']export-conversation-select["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-conversation-select must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /id=["']export-filename-input["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-filename-input must not have inline hardcoded blue colors",
  );

  // bounce-btn should configure export modal for WAV mixdown and populate conversations
  assert.match(
    workbenchContent,
    /getElementById\(["']bounce-btn["']\)[\s\S]*?openExportModal\(\s*["']wav["']\s*\)/i,
    "bounce-btn must call openExportModal with 'wav' before opening modal",
  );

  // Drag-and-drop import listeners are attached to the element
  assert.match(workbenchContent, /addEventListener\s*\(\s*["']dragover["']/);
  assert.match(workbenchContent, /addEventListener\s*\(\s*["']drop["']/);
});

test("shadow-claw-daw-workbench: resolveDropAction determines context-sensitive action based on target and dragged payload", () => {
  // 1. Dropping session file anywhere on workbench
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: null,
      file: { name: "summer.dawproject" },
    }),
    { action: "import_session", format: "dawproject" },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: null,
      file: { name: "groove.shadow-claw-daw.json" },
    }),
    { action: "import_session", format: "scdaw-json" },
  );

  // 2. Dropping MIDI file onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_bass",
      file: { name: "bassline.mid" },
    }),
    { action: "import_track_midi", trackId: "trk_bass", format: "midi" },
  );

  // 3. Dropping audio WAV file onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_drums",
      file: { name: "kick.wav" },
    }),
    { action: "import_track_audio", trackId: "trk_drums", format: "wav" },
  );

  // 4. Dragging plugin from browser onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_lead",
      plugin: { kind: "audio_fx", type: "delay", feedback: 0.4 },
    }),
    {
      action: "add_fx",
      trackId: "trk_lead",
      fx: { kind: "audio_fx", type: "delay", feedback: 0.4 },
    },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_lead",
      plugin: { kind: "preset", id: "acid-squelch" },
    }),
    { action: "apply_preset", trackId: "trk_lead", preset: "acid-squelch" },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_drums",
      plugin: { kind: "instrument", type: "drums" },
    }),
    { action: "load_instrument", trackId: "trk_drums", instrument: "drums" },
  );
});

test("scdaw redesign: enforces Mobile-First, Responsive Design, Graceful Degradation, BEM, and ARIA compliance", async () => {
  const workbenchContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
      import.meta.url,
    ),
    "utf-8",
  );
  const transportContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js",
      import.meta.url,
    ),
    "utf-8",
  );
  const statusbarContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-status-bar/shadow-claw-daw-status-bar.js",
      import.meta.url,
    ),
    "utf-8",
  );
  const stylesContent = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-styles/shared-styles.js",
      import.meta.url,
    ),
    "utf-8",
  );

  // 1. Mobile First Architecture
  // Workbench base styles must be mobile-first without desktop-first max-width container queries
  assert.doesNotMatch(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*max-width:\s*680px\s*\)/,
    "Workbench styles should be mobile-first, not desktop-first with max-width container queries",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)/,
    "Workbench should progressively enhance via min-width container queries",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*1024px\s*\)/,
    "Workbench should progressively enhance desktop multi-pane grid via min-width container query",
  );

  // Transport base styles must be mobile-first
  assert.match(
    transportContent,
    /@container shadow-claw-daw-transport\s*\(\s*min-width:\s*640px\s*\)/,
    "Transport bar should progressively enhance via min-width container query",
  );

  // 2. Responsive Design (No horizontal overflow & fluid sizing)
  assert.match(
    workbenchContent,
    /grid-template-columns:\s*repeat\(4,\s*1fr\)/,
    "Project buttons must use responsive 4-column grid on mobile to prevent overflow",
  );
  assert.match(
    workbenchContent,
    /grid-template-columns:\s*repeat\([23],\s*1fr\)/,
    "Actions must use responsive grid on mobile",
  );
  assert.match(
    workbenchContent,
    /scdaw-workbench__btn--fullscreen|fullscreen-btn/,
    "Workbench toolbar must include a fullscreen toggle button",
  );
  assert.match(
    workbenchContent,
    /\.scdaw-workbench--fullscreen|:host\(\.scdaw-workbench--fullscreen\)/,
    "Workbench styles must declare full screen fixed overlay styles",
  );
  assert.match(
    workbenchContent,
    /overflow-x:\s*hidden/,
    "Workbench root must constrain horizontal overflow",
  );
  assert.match(
    transportContent,
    /overflow-x:\s*hidden/,
    "Transport bar must constrain horizontal overflow",
  );

  // 3. Degrades Gracefully (Fallback media queries)
  assert.match(
    workbenchContent,
    /@media\s*\(\s*min-width:\s*640px\s*\)/,
    "Workbench should provide fallback media queries for graceful degradation",
  );
  assert.match(
    transportContent,
    /@media\s*\(\s*min-width:\s*640px\s*\)/,
    "Transport should provide fallback media queries for graceful degradation",
  );

  // 4. Strict BEM Naming Conventions
  // Workbench BEM classes
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__header/);
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__title-bar/);
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__toolbar/);
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--project/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--views/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-toggles/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__view-switcher/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--actions/,
  );
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__dock-grid/);
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__center-stack/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-panel--browser/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-panel--mixer/,
  );

  // Transport BEM classes
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__group--playback/,
  );
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__btn--rec/);
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__btn--metro/);
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__group--tempo/,
  );
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__pos/);
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__item--bpm/);
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__item--swing/,
  );
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__item--panic/,
  );

  // Statusbar BEM classes
  assert.match(statusbarContent, /class=["'][^"']*scdaw-statusbar__group/);
  assert.match(
    statusbarContent,
    /class=["'][^"']*scdaw-statusbar__stat--audio/,
  );
  assert.match(
    statusbarContent,
    /class=["'][^"']*scdaw-statusbar__stat--project/,
  );

  // 5. Accessible (ARIA Compliant)
  // Landmarks
  assert.match(workbenchContent, /role=["']banner["']/);
  assert.match(workbenchContent, /role=["']toolbar["']/);
  assert.match(workbenchContent, /role=["']menu["']/);
  assert.match(workbenchContent, /role=["']menuitemradio["']/);
  assert.match(workbenchContent, /role=["']main["']/);
  assert.match(workbenchContent, /role=["']region["']/);
  assert.match(workbenchContent, /role=["']contentinfo["']/);
  assert.match(transportContent, /role=["']status["']/);
  assert.match(statusbarContent, /role=["']status["']/);

  // Controls & States
  assert.match(workbenchContent, /aria-controls=["']browser-container["']/);
  assert.match(workbenchContent, /aria-controls=["']mixer-container["']/);
  assert.match(workbenchContent, /aria-pressed=/);
  assert.match(workbenchContent, /aria-selected=/);
  assert.match(transportContent, /aria-label=["']Audio Transport Controls["']/);
  assert.match(
    transportContent,
    /aria-label=["']Tempo in beats per minute["']/,
  );
  assert.match(transportContent, /aria-label=["']Groove swing percentage["']/);

  // Focus visible styles
  assert.match(stylesContent, /:focus-visible/);
  assert.match(stylesContent, /outline-offset:\s*2px/);
  assert.match(
    stylesContent,
    /\.hidden,\s*\[hidden\]\s*\{\s*display:\s*none\s*!important/,
  );
});

test("shadow-claw-daw-engine & components: selectTrack synchronizes selectedTrackId across Timeline, Editor, Device Rack, and Mixer", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const p = scdaw.getProject();
  assert.ok(p.tracks.length >= 2);
  assert.ok(scdaw.selectedTrackId, "scdaw must expose selectedTrackId signal");
  assert.equal(
    typeof scdaw.selectTrack,
    "function",
    "scdaw must expose selectTrack(trackId)",
  );

  const firstTrackId = p.tracks[0].id;
  const secondTrackId = p.tracks[1].id;

  scdaw.selectTrack(firstTrackId);
  assert.equal(scdaw.selectedTrackId.get(), firstTrackId);
  assert.equal(scdaw.getState().selectedTrackId, firstTrackId);

  scdaw.selectTrack(secondTrackId);
  assert.equal(scdaw.selectedTrackId.get(), secondTrackId);
  assert.equal(scdaw.getState().selectedTrackId, secondTrackId);

  // Ignoring non-existent track ID preserves current selection
  scdaw.selectTrack("non_existent_track_999");
  assert.equal(scdaw.selectedTrackId.get(), secondTrackId);
});

test("shadow-claw-daw-timeline & shadow-claw-daw-mixer: clicking M (Mute) and S (Solo) buttons toggles track mute and solo state on and off", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");
  const { ShadowClawDawMixer } =
    await import("../.agents/scripts/components/shadow-claw-daw-mixer/shadow-claw-daw-mixer.js");

  await scdaw.resetProject({ template: "basic-beat" });
  const initialProject = scdaw.getProject();
  const trackId = initialProject.tracks[0].id;
  assert.equal(initialProject.tracks[0].mute, false);
  assert.equal(initialProject.tracks[0].solo, false);

  // 1. Test ShadowClawDawTimeline Mute & Solo buttons
  const timeline = new ShadowClawDawTimeline();
  const makeBtnMock = (id) => {
    const listeners = new Map();
    const btn = {
      dataset: { track: id },
      addEventListener: (evt, fn) => listeners.set(evt, fn),
      click: () =>
        listeners.get("click")?.({
          target: btn,
          currentTarget: btn,
          stopPropagation() {},
          preventDefault() {},
        }),
    };
    return btn;
  };

  let timelineMuteBtn = makeBtnMock(trackId);
  let timelineSoloBtn = makeBtnMock(trackId);

  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".mute-btn") {
        timelineMuteBtn = makeBtnMock(trackId);
        return [timelineMuteBtn];
      }
      if (sel === ".solo-btn") {
        timelineSoloBtn = makeBtnMock(trackId);
        return [timelineSoloBtn];
      }
      return [];
    },
  };

  timeline.render();

  // Click M in Timeline -> mutes track
  timelineMuteBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].mute,
    true,
    "Clicking M in Timeline must set track.mute = true",
  );

  // Re-render Timeline and verify muted button state + click M a second time -> unmutes track
  timeline.render();
  assert.match(
    timeline.shadowRoot.innerHTML,
    new RegExp(
      `class="[^"]*btn-danger[^"]*mute-btn"[^>]*data-track="${trackId}"[^>]*aria-pressed="true"`,
    ),
  );
  timelineMuteBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].mute,
    false,
    "Clicking M a second time in Timeline must set track.mute = false",
  );

  // Click S in Timeline -> solos track
  timeline.render();
  timelineSoloBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].solo,
    true,
    "Clicking S in Timeline must set track.solo = true",
  );

  // Re-render Timeline and click S a second time -> unsolos track
  timeline.render();
  timelineSoloBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].solo,
    false,
    "Clicking S a second time in Timeline must set track.solo = false",
  );

  // 2. Test ShadowClawDawMixer Mute & Solo buttons across multiple clicks without full re-render
  const mixer = new ShadowClawDawMixer();
  const mixerMuteBtn = makeBtnMock(trackId);
  const mixerSoloBtn = makeBtnMock(trackId);

  mixer.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".mute-btn") return [mixerMuteBtn];
      if (sel === ".solo-btn") return [mixerSoloBtn];
      return [];
    },
  };

  mixer.render();

  // Click M in Mixer 1st time -> mutes track
  mixerMuteBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].mute,
    true,
    "Clicking M in Mixer 1st time must mute track",
  );

  // Click M in Mixer 2nd time (without calling mixer.render(), since shouldPreserveMixerDom preserves DOM) -> unmutes track
  mixerMuteBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].mute,
    false,
    "Clicking M in Mixer 2nd time must unmute track even when DOM is preserved in-place",
  );

  // Click S in Mixer 1st time -> solos track
  mixerSoloBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].solo,
    true,
    "Clicking S in Mixer 1st time must solo track",
  );

  // Click S in Mixer 2nd time (without calling mixer.render()) -> unsolos track
  mixerSoloBtn.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(
    scdaw.getProject().tracks[0].solo,
    false,
    "Clicking S in Mixer 2nd time must unsolo track even when DOM is preserved in-place",
  );
});

test("shadow-claw-daw-editor: velocity stalks align 1:1 inside .grid-area with .pr-key + .pr-cells geometry and support interactive velocity editing", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");

  // 1. Pure helpers: computeStepVelocity & calculateVelocityFromPointer
  assert.equal(computeStepVelocity([], 0), 0);
  assert.equal(
    computeStepVelocity(
      [
        { position: 0, pitch: 42, velocity: 0.55 },
        { position: 0, pitch: 36, velocity: 0.95 },
      ],
      0,
    ),
    0.95,
    "computeStepVelocity returns max note velocity at a step when multiple notes overlap",
  );

  const stalkRect = { top: 200, bottom: 240, height: 40 };
  assert.equal(
    calculateVelocityFromPointer({ clientY: 200, rect: stalkRect }),
    1.0,
    "Clicking top of velocity stalk sets velocity to 1.0 (100%)",
  );
  assert.equal(
    calculateVelocityFromPointer({ clientY: 220, rect: stalkRect }),
    0.5,
    "Clicking middle of velocity stalk sets velocity to 0.5 (50%)",
  );
  assert.equal(
    calculateVelocityFromPointer({ clientY: 240, rect: stalkRect }),
    0.05,
    "Clicking bottom of velocity stalk clamps velocity to minimum 0.05 (5%)",
  );

  // 2. DOM Alignment inside .grid-area
  await scdaw.sendCommand("reset_project", {});
  const track = scdaw.getProject().tracks[0];
  scdaw.selectTrack(track.id);

  const editor = new ShadowClawDawEditor();
  const stalkHandlers = {};
  const mockStalkStep0 = {
    dataset: { step: "0" },
    getBoundingClientRect: () => ({ top: 200, bottom: 240, height: 40 }),
    addEventListener: (evt, fn) => {
      stalkHandlers[evt] = fn;
    },
  };

  editor.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".vel-stalk") return [mockStalkStep0];
      return [];
    },
  };

  editor.render();

  const html = editor.shadowRoot.innerHTML;
  // .velocity-stalks MUST be rendered inside .grid-area (before closing .grid-area / .editor-container)
  // and MUST contain a 48px .pr-key.vel-key spacer + .pr-cells.vel-cells with min-width: 24px on .vel-stalk
  const gridAreaIndex = html.indexOf('<div class="grid-area">');
  const velocityStalksIndex = html.indexOf('class="velocity-stalks"');
  const editorContainerCloseIndex = html.lastIndexOf(
    "</div>\n        </div>\n      </div>",
  );
  assert.ok(gridAreaIndex !== -1, ".grid-area must exist");
  assert.ok(
    velocityStalksIndex > gridAreaIndex,
    ".velocity-stalks must be inside .grid-area",
  );
  assert.ok(
    velocityStalksIndex < editorContainerCloseIndex,
    ".velocity-stalks must be inside .grid-area, not outside .editor-container",
  );
  assert.match(
    html,
    /class="pr-key vel-key"/,
    ".velocity-stalks must include a sticky 48px .pr-key.vel-key column to align with note rows",
  );
  assert.match(
    html,
    /class="pr-cells vel-cells"/,
    ".velocity-stalks must wrap stalks in .pr-cells.vel-cells to match .pr-row flex geometry",
  );
  assert.match(
    html,
    /\.vel-stalk\s*\{[^}]*min-width:\s*24px/s,
    ".vel-stalk CSS must specify min-width: 24px matching .pr-cell",
  );

  // 3. Interactive velocity adjustment via pointerdown on .vel-stalk
  assert.equal(
    typeof stalkHandlers.pointerdown,
    "function",
    ".vel-stalk must bind pointerdown listener for interactive velocity editing",
  );
  stalkHandlers.pointerdown({
    clientY: 220,
    preventDefault: () => {},
  });
  await new Promise((r) => setTimeout(r, 10));

  const updatedTrack = scdaw
    .getProject()
    .tracks.find((t) => t.id === editor._selectedTrackId);
  const step0Notes = updatedTrack.notes.filter((n) => n.position === 0);
  assert.ok(step0Notes.length > 0, "Selected track has note(s) at step 0");
  assert.equal(
    step0Notes[0].velocity,
    0.5,
    "Pointerdown at vertical midpoint of .vel-stalk updates step 0 note velocity to 0.5",
  );
});

test("shadow-claw-daw-timeline: renders audio tracks, audio clips, and toggles automation lanes with ARIA compliance", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

  await scdaw.resetProject({ template: "empty" });

  // Add an audio track with a clip
  const addRes = await scdaw.sendCommand("add_track", {
    kind: "audio",
    name: "Lead Vocal",
  });
  const audioTrackId = addRes.trackId;

  await scdaw.sendCommand("add_audio_clip", {
    trackId: audioTrackId,
    clip: {
      id: "clip_vox_chorus",
      name: "Vocal Chorus",
      time: 1,
      duration: 2,
    },
  });

  // Set an automation point
  await scdaw.sendCommand("set_automation", {
    trackId: audioTrackId,
    param: "volume",
    time: 1,
    value: 0.9,
  });

  const timeline = new ShadowClawDawTimeline();
  let addAudioBtn = null;
  let autoBtn = null;

  const makeBtnMock = () => {
    const listeners = new Map();
    const btn = {
      dataset: { track: audioTrackId, param: "volume" },
      addEventListener: (evt, fn) => listeners.set(evt, fn),
      click: () =>
        listeners.get("click")?.({
          target: btn,
          currentTarget: btn,
          stopPropagation() {},
          preventDefault() {},
        }),
    };
    return btn;
  };

  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: (id) => {
      if (id === "add-audio-btn") {
        addAudioBtn = makeBtnMock();
        return addAudioBtn;
      }
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === ".auto-btn") {
        autoBtn = makeBtnMock();
        return [autoBtn];
      }
      return [];
    },
  };

  timeline.render();

  // Verify presence of Add Audio button
  assert.ok(addAudioBtn, "#add-audio-btn element exists in timeline");
  assert.match(
    timeline.shadowRoot.innerHTML,
    /id="add-audio-btn"[^>]*aria-label="Add audio track"/,
  );

  // Verify audio track and audio clip rendered with ARIA attributes
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*scdaw-timeline__clip--audio[^"]*"[^>]*role="button"[^>]*aria-label="Audio clip Vocal Chorus/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*scdaw-timeline__clip-handle--left[^"]*"[^>]*role="slider"[^>]*aria-label="Trim start for Vocal Chorus"[^>]*title="Drag to trim start"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*scdaw-timeline__clip-handle--right[^"]*"[^>]*role="slider"[^>]*aria-label="Resize duration for Vocal Chorus"[^>]*title="Drag to resize duration"/,
  );

  // Verify Record Arm and Import buttons on audio track header
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*record-arm-btn[^"]*"[^>]*aria-label="Arm recording for Lead Vocal"[^>]*aria-pressed="false"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*import-audio-btn[^"]*"[^>]*aria-label="Import audio file into Lead Vocal"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*delete-track-btn[^"]*"[^>]*aria-label="Delete Lead Vocal"/,
  );

  // Toggle automation lane
  assert.equal(timeline._expandedAutomation.has(audioTrackId), false);
  autoBtn.click();
  assert.equal(timeline._expandedAutomation.has(audioTrackId), true);

  // Verify automation row and controls rendered
  assert.match(
    timeline.shadowRoot.innerHTML,
    new RegExp(
      `class="[^"]*automation-row[^"]*"[^>]*data-track="${audioTrackId}"`,
    ),
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*auto-param-select[^"]*"[^>]*aria-label="Automation parameter for Lead Vocal"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*auto-lane[^"]*"[^>]*role="application"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /class="[^"]*scdaw-timeline__auto-svg[^"]*"/,
  );
});

test("shadow-claw-daw-timeline: track header enforces strict overflow containment, max-width, and non-overlapping controls", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

  await scdaw.resetProject({ template: "empty" });

  const addRes = await scdaw.sendCommand("add_track", {
    kind: "audio",
    name: "Audio 1",
  });

  const timeline = new ShadowClawDawTimeline();
  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelectorAll: () => [],
  };
  timeline.render();
  const html = timeline.shadowRoot.innerHTML;

  // 1. Verify stylesheet guarantees overflow containment and max-width on track-header
  assert.match(
    html,
    /\.scdaw-timeline__track-header,\s*\.track-header\s*\{[^}]*max-width:\s*var\(--track-header-w\)/,
    "Track header must declare max-width: var(--track-header-w) to prevent expanding into lane area",
  );
  assert.match(
    html,
    /\.scdaw-timeline__track-header,\s*\.track-header\s*\{[^}]*overflow:\s*hidden/,
    "Track header must declare overflow: hidden to contain all child controls",
  );

  // 2. Verify controls container wraps and respects 100% max-width
  assert.match(
    html,
    /\.scdaw-timeline__controls\s*\{[^}]*flex-wrap:\s*wrap/,
    "Track controls container must enable flex-wrap: wrap",
  );
  assert.match(
    html,
    /\.scdaw-timeline__controls\s*\{[^}]*max-width:\s*100%/,
    "Track controls container must declare max-width: 100%",
  );

  // 3. Verify markup separates track title and delete button into .scdaw-timeline__track-top
  assert.match(
    html,
    /class="[^"]*scdaw-timeline__track-top[^"]*"[\s\S]*?class="[^"]*delete-track-btn[^"]*"[^>]*aria-label="Delete Audio 1"/,
    "Delete button must reside in .scdaw-timeline__track-top alongside track title",
  );

  // 4. Verify playback & mixing buttons reside in .scdaw-timeline__controls
  assert.match(
    html,
    /class="[^"]*scdaw-timeline__controls[^"]*"[\s\S]*?class="[^"]*record-arm-btn[^"]*"[\s\S]*?class="[^"]*import-audio-btn[^"]*"[\s\S]*?class="[^"]*mute-btn[^"]*"[\s\S]*?class="[^"]*solo-btn[^"]*"/,
    "Track mixing controls must reside together inside .scdaw-timeline__controls",
  );
});

test("scdaw ground-up responsive toolbar & container queries: flattened sibling toolbar groups, zero view-switcher scrollbar/overlap, @supports-isolated @media fallbacks, and full custom element container query + ARIA compliance", async () => {
  const [
    workbenchContent,
    transportContent,
    timelineContent,
    editorContent,
    browserContent,
    devicesContent,
    statusbarContent,
    sequencerContent,
    mixerContent,
    knobContent,
    stylesContent,
  ] = await Promise.all([
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-browser/shadow-claw-daw-browser.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-devices/shadow-claw-daw-devices.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-status-bar/shadow-claw-daw-status-bar.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-sequencer.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-mixer/shadow-claw-daw-mixer.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-knob/shadow-claw-daw-knob.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-styles/shared-styles.js",
        import.meta.url,
      ),
      "utf-8",
    ),
  ]);

  // 1. Shared styles (.btn and .badge) enforce intrinsic non-shrinking single-line pills/buttons
  assert.match(
    stylesContent,
    /\.btn\s*\{[^}]*white-space:\s*nowrap/s,
    ".btn must enforce white-space: nowrap",
  );
  assert.match(
    stylesContent,
    /\.btn\s*\{[^}]*flex-shrink:\s*0/s,
    ".btn must enforce flex-shrink: 0 so buttons never crush or spill out of flex groups",
  );
  assert.match(
    stylesContent,
    /\.badge\s*\{[^}]*white-space:\s*nowrap/s,
    ".badge must enforce white-space: nowrap so badges like 'Synth Preset' or '1 Bar (4/4)' never wrap mid-pill",
  );
  assert.match(
    stylesContent,
    /\.badge\s*\{[^}]*flex-shrink:\s*0/s,
    ".badge must enforce flex-shrink: 0",
  );

  // 2. Workbench toolbar groups must be flattened sibling children of .scdaw-workbench__toolbar
  //    and .scdaw-workbench__view-switcher must NOT use overflow-x: auto (no scrollbar over Bounce WAV)
  assert.doesNotMatch(
    workbenchContent,
    /\.scdaw-workbench__view-switcher\s*\{[^}]*overflow-x:\s*auto/s,
    ".scdaw-workbench__view-switcher must not use overflow-x: auto which spawns a scrollbar over adjacent buttons",
  );
  assert.match(
    workbenchContent,
    /scdaw-workbench__toolbar-group--docks/,
    "Dock toggles should be a dedicated toolbar group (--docks) sibling so Browser/Studio/Mixer flow directly next to Reset",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?\.scdaw-workbench__toolbar-group\s*\{[^}]*flex:\s*0\s+0\s+auto/,
    "At >= 640px, .scdaw-workbench__toolbar-group must use flex: 0 0 auto so groups never shrink below content width or overlap Bounce WAV",
  );

  // 3. @media fallbacks must be isolated inside @supports not (container-type: inline-size)
  //    so desktop viewports never override narrow docked container queries
  for (const [name, content] of [
    ["shadow-claw-daw-workbench.js", workbenchContent],
    ["shadow-claw-daw-transport.js", transportContent],
    ["shadow-claw-daw-editor.js", editorContent],
    ["shadow-claw-daw-timeline.js", timelineContent],
    ["shadow-claw-daw-status-bar.js", statusbarContent],
  ]) {
    assert.match(
      content,
      /@supports\s+not\s*\(\s*container-type:\s*inline-size\s*\)/,
      `${name} must isolate @media fallbacks inside @supports not (container-type: inline-size)`,
    );
  }

  // 4. All layout custom elements must declare container-type: inline-size on :host
  //    and strictly use mobile-first min-width @container queries (never desktop-first max-width)
  for (const [name, content] of [
    ["shadow-claw-daw-workbench.js", workbenchContent],
    ["shadow-claw-daw-transport.js", transportContent],
    ["shadow-claw-daw-timeline.js", timelineContent],
    ["shadow-claw-daw-editor.js", editorContent],
    ["shadow-claw-daw-browser.js", browserContent],
    ["shadow-claw-daw-devices.js", devicesContent],
    ["shadow-claw-daw-status-bar.js", statusbarContent],
    ["shadow-claw-daw-sequencer.js", sequencerContent],
    ["shadow-claw-daw-mixer.js", mixerContent],
  ]) {
    assert.match(
      content,
      /container-type:\s*inline-size/,
      `${name} must establish container-type: inline-size`,
    );
    assert.doesNotMatch(
      content,
      /@container[^{]*\(\s*max-width:/,
      `${name} must be strictly Mobile-First (min-width @container queries, never max-width)`,
    );
  }

  // 5. Transport bar at >= 640px must allow wrapping and maintain gap so 001:1:1 and BPM never collide
  assert.match(
    transportContent,
    /@container shadow-claw-daw-transport\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?flex-wrap:\s*wrap/,
    "shadow-claw-daw-transport must allow flex-wrap: wrap in its >= 640px container rule so playback and tempo groups never collide or clip Panic",
  );

  // 6. Timeline uses @container shadow-claw-daw-timeline instead of bare @media for track header width
  assert.match(
    timelineContent,
    /@container shadow-claw-daw-timeline\s*\(\s*min-width:\s*520px\s*\)/,
    "shadow-claw-daw-timeline must use @container shadow-claw-daw-timeline to expand --track-header-w only when the timeline container itself is wide",
  );

  // 6b. Timeline establishes balanced gutter spacing (using a custom property for width) and accessible clip resize handles
  assert.match(
    timelineContent,
    /--timeline-gutter-width:\s*(?:1[2-9]|2[0-9])px/,
    "shadow-claw-daw-timeline must declare --timeline-gutter-width CSS custom property for balanced gutters",
  );
  assert.match(
    timelineContent,
    /--timeline-gutter-l:\s*var\(--timeline-gutter-width\)/,
    "shadow-claw-daw-timeline must declare left gutter custom property referencing --timeline-gutter-width",
  );
  assert.match(
    timelineContent,
    /--timeline-gutter-r:\s*var\(--timeline-gutter-width\)/,
    "shadow-claw-daw-timeline must declare right gutter custom property referencing --timeline-gutter-width",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__ruler[^{]*\{[^}]*margin-left:\s*calc\([^}]*--timeline-gutter-l/,
    "shadow-claw-daw-timeline ruler must offset left margin using --timeline-gutter-l to balance with lanes",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__lane[^{]*\{[^}]*margin-left:\s*var\(--timeline-gutter-l/,
    "shadow-claw-daw-timeline lane must apply left margin using --timeline-gutter-l to surround tracks with balanced gutters",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__lane[^{]*\{[^}]*margin-right:\s*var\(--timeline-gutter-r/,
    "shadow-claw-daw-timeline lane must apply right margin using --timeline-gutter-r to surround tracks with balanced gutters",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__track-header[^{]*\{[^}]*left:\s*0/,
    "shadow-claw-daw-timeline track header must be docked flush to the left boundary without empty gaps",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__clip-handle\s*\{[^}]*width:\s*(?:1[2-9]|2[0-9])px/,
    "shadow-claw-daw-timeline clip handles must provide at least 12px hit area for reliable dragging and edge resizing",
  );

  // 6c. Timeline establishes interactive snap mode control (Beat / Bar / Off)
  assert.match(
    timelineContent,
    /timeline-snap-btn|scdaw-timeline__snap-btn/,
    "shadow-claw-daw-timeline must provide a snap mode control in the toolbar",
  );

  // 6d. Track header includes mobile-first, touch-friendly track reorder controls (grab handle and nudge buttons)
  assert.match(
    timelineContent,
    /scdaw-timeline__reorder-handle|scdaw-timeline__track-reorder/,
    "shadow-claw-daw-timeline track header must include track reorder grab handle",
  );
  assert.match(
    timelineContent,
    /scdaw-timeline__nudge-btn--up/,
    "shadow-claw-daw-timeline track header must include touch-friendly Move Up nudge button",
  );
  assert.match(
    timelineContent,
    /scdaw-timeline__nudge-btn--down/,
    "shadow-claw-daw-timeline track header must include touch-friendly Move Down nudge button",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__reorder-handle\s*\{[^}]*touch-action:\s*none/,
    "shadow-claw-daw-timeline reorder handle must specify touch-action: none for touch dragging",
  );

  // 7. Knob implements WCAG role="slider", keyboard navigation, touch-action: none, and BEM classes
  assert.match(knobContent, /role=["']slider["']/);
  assert.match(knobContent, /:host\s*\{[^}]*touch-action:\s*none/);
  assert.match(knobContent, /:host\s*\{[^}]*-webkit-user-select:\s*none/);
  assert.match(knobContent, /shadow-claw-daw-knob/);

  // 8. Device rack specifies overscroll-behavior-x: contain and touch containment to prevent mobile jumping
  assert.match(
    devicesContent,
    /overscroll-behavior-x:\s*contain/,
    "shadow-claw-daw-devices must specify overscroll-behavior-x: contain to prevent parent scroll jumping on touch gestures",
  );
});

test("shadow-claw-daw-browser & shadow-claw-daw-workbench: mobile-first container query height capping and internal scroll containment", async () => {
  const [workbenchContent, browserContent] = await Promise.all([
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-browser/shadow-claw-daw-browser.js",
        import.meta.url,
      ),
      "utf-8",
    ),
  ]);

  // 1. Mobile-First base styles for #browser-container in workbench
  // Bounded height cap so browser does not push workspace out of view on mobile
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*max-height:\s*clamp\(/,
    "#browser-container must enforce a mobile-first bounded max-height with clamp()",
  );
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*overflow:\s*hidden/,
    "#browser-container must enforce overflow: hidden to contain scrollable children",
  );
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*min-height:\s*0/,
    "#browser-container must enforce min-height: 0 to allow flex/grid shrinking",
  );

  // 2. Progressive enhancement for tablet/desktop in @container shadow-claw-daw-workbench (min-width: 640px)
  // Height is capped relative to center-stack UI elements and viewport
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?#browser-container\s*\{[^}]*max-height:\s*var\(--center-stack-h/,
    "#browser-container must cap height relative to center-stack UI elements (--center-stack-h) at >= 640px container width",
  );

  // 3. Dynamic height synchronization: workbench measures #center-stack and sets --center-stack-h
  assert.match(
    workbenchContent,
    /--center-stack-h/,
    "Workbench must define and update --center-stack-h CSS variable",
  );

  // 4. shadow-claw-daw-browser internal styles: :host and inner panel must not expand unboundedly
  assert.match(
    browserContent,
    /:host\s*\{[^}]*min-height:\s*0/,
    "shadow-claw-daw-browser :host must declare min-height: 0",
  );
  assert.match(
    browserContent,
    /:host\s*\{[^}]*max-height:\s*100%/,
    "shadow-claw-daw-browser :host must declare max-height: 100%",
  );
  assert.match(
    browserContent,
    /:host\s*\{[^}]*overflow:\s*hidden/,
    "shadow-claw-daw-browser :host must declare overflow: hidden",
  );

  // 5. shadow-claw-daw-browser item list: flex shrink and scroll containment per modern-web-guidance
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*min-height:\s*0/,
    ".item-list must declare min-height: 0 so flex child shrinks and scrolls",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*overflow-y:\s*auto/,
    ".item-list must declare overflow-y: auto",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*overscroll-behavior:\s*contain/,
    ".item-list must declare overscroll-behavior: contain to prevent scroll chaining",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*scrollbar-gutter:\s*stable/,
    ".item-list must declare scrollbar-gutter: stable to prevent layout shifts",
  );

  // 6. Fixed elements inside shadow-claw-daw-browser must have flex-shrink: 0
  assert.match(
    browserContent,
    /\.scdaw-browser__header[^}]*flex-shrink:\s*0/,
    "Browser header must declare flex-shrink: 0",
  );
  assert.match(
    browserContent,
    /\.search-box[^}]*flex-shrink:\s*0/,
    "Search box must declare flex-shrink: 0",
  );

  // 7. Internal container query @container shadow-claw-daw-browser (min-width: ...) for component-level reactivity
  assert.match(
    browserContent,
    /@container shadow-claw-daw-browser\s*\(\s*min-width:\s*\d+px\s*\)/,
    "shadow-claw-daw-browser must declare internal mobile-first container query @container shadow-claw-daw-browser",
  );
});

test("shadow-claw-daw-devices: constructs device chain for all 9 roster instruments and new FX", () => {
  const instruments = [
    "808",
    "cubed",
    "pluck",
    "tubular",
    "neon",
    "noise-pad",
    "korpus",
    "nano",
    "soundfont",
  ];
  for (const inst of instruments) {
    const track = {
      id: `trk_${inst}`,
      name: inst.toUpperCase(),
      kind: "synth",
      instrument: inst,
      params: { cutoff: 1200 },
      fx: [{ type: "maximizer", threshold: -6 }],
      midiFx: [{ type: "zeitgeist", template: "swing16" }],
    };
    const chain = getDeviceChainForTrack(track);
    assert.equal(chain.length, 3);
    assert.equal(chain[0].role, "midi-fx");
    assert.equal(chain[0].type, "zeitgeist");
    assert.equal(chain[1].role, "instrument");
    assert.equal(chain[1].type, inst);
    assert.equal(chain[2].role, "audio-fx");
    assert.equal(chain[2].type, "maximizer");
  }
});

test("shadow-claw-daw-browser: _getItems lists all 9 roster instruments, Audio FX, and MIDI FX", () => {
  const browser = new ShadowClawDawBrowser();
  const items = browser._getItems();
  const deviceItems = items.filter((i) => i.type === "devices");

  // Roster instruments
  const instKinds = [
    "808",
    "cubed",
    "pluck",
    "tubular",
    "neon",
    "noise-pad",
    "korpus",
    "nano",
    "soundfont",
    "synth",
    "drums",
  ];
  for (const kind of instKinds) {
    const found = deviceItems.find((i) => i.kind === kind);
    assert.ok(found, `Instrument kind '${kind}' missing from browser devices`);
    assert.equal(found.category, "Instrument");
  }

  // Audio FX
  const fxTypes = [
    "autotune",
    "vocoder",
    "maximizer",
    "tidal",
    "transient",
    "sidechain",
  ];
  for (const fx of fxTypes) {
    const found = deviceItems.find(
      (i) => i.id === `fx_${fx}` || i.name.toLowerCase().includes(fx),
    );
    assert.ok(found, `Audio FX '${fx}' missing from browser devices`);
    assert.equal(found.category, "Audio FX");
  }

  // MIDI FX
  const mfxTypes = ["zeitgeist", "notefilter", "chord", "humanize"];
  for (const mfx of mfxTypes) {
    const found = deviceItems.find(
      (i) => i.id === `mfx_${mfx}` || i.name.toLowerCase().includes(mfx),
    );
    assert.ok(found, `MIDI FX '${mfx}' missing from browser devices`);
    assert.equal(found.category, "MIDI FX");
  }
});

test("Performance: shadow-claw-daw-timeline, shadow-claw-daw-sequencer (hidden), and shadow-claw-daw-editor skip DOM rebuilds when only track volume/pan/params change", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");
  const { ShadowClawDawSequencer } =
    await import("../.agents/scripts/components/shadow-claw-daw-sequencer.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");

  await scdaw.resetProject({ template: "basic-beat" });

  // 1. ShadowClawDawTimeline
  const timeline = new ShadowClawDawTimeline();
  let timelineHtmlSets = 0;
  let timelineHtml = "";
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
    querySelectorAll: () => [],
  };
  const origRaf = globalThis.requestAnimationFrame;
  const origCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  // 2. ShadowClawDawSequencer (hidden)
  const sequencer = new ShadowClawDawSequencer();
  let seqHtmlSets = 0;
  let seqHtml = "";
  sequencer.classList = { contains: (c) => c === "hidden" };
  sequencer.shadowRoot = {
    get innerHTML() {
      return seqHtml;
    },
    set innerHTML(v) {
      seqHtmlSets++;
      seqHtml = v;
    },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  // 3. ShadowClawDawEditor
  const editor = new ShadowClawDawEditor();
  let editorHtml = "";
  let syncNotesCalls = 0;
  const fakeGridEl = {
    scrollTop: 0,
    scrollLeft: 0,
    clientHeight: 340,
    addEventListener: () => {},
  };
  editor.shadowRoot = {
    get innerHTML() {
      return editorHtml;
    },
    set innerHTML(v) {
      editorHtml = v;
    },
    getElementById: () => null,
    querySelector: (sel) => (sel === ".grid-area" ? fakeGridEl : null),
    querySelectorAll: () => [],
  };
  const origSyncNotes = editor._syncNotes.bind(editor);
  editor._syncNotes = (...args) => {
    syncNotesCalls++;
    return origSyncNotes(...args);
  };

  try {
    timeline.connectedCallback();
    sequencer.connectedCallback();
    editor.connectedCallback();

    const initialTimelineSets = timelineHtmlSets;
    const initialSeqSets = seqHtmlSets;
    const initialSyncCalls = syncNotesCalls;

    // Mutate volume & pan via sendCommand (e.g. on pointerup commit)
    await scdaw.sendCommand("set_track", {
      trackId: "trk_drums",
      volume: 0.42,
      pan: -0.25,
    });

    assert.equal(
      seqHtmlSets,
      initialSeqSets,
      "Hidden shadow-claw-daw-sequencer must not rebuild DOM",
    );
    assert.equal(
      timelineHtmlSets,
      initialTimelineSets,
      "shadow-claw-daw-timeline must not rebuild DOM when only mixer volume/pan change",
    );
    assert.equal(
      syncNotesCalls,
      initialSyncCalls,
      "shadow-claw-daw-editor must not run _syncNotes when track notes did not change",
    );
  } finally {
    timeline.disconnectedCallback();
    sequencer.disconnectedCallback();
    editor.disconnectedCallback();
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
  }
});

test("Performance: shadow-claw-daw-status-bar._sync() and shadow-claw-daw-timeline._updatePlayhead() never call scdaw.getProject()", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawStatusBar } =
    await import("../.agents/scripts/components/shadow-claw-daw-status-bar/shadow-claw-daw-status-bar.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

  await scdaw.resetProject({ template: "basic-beat" });

  const statusbar = new ShadowClawDawStatusBar();
  statusbar.shadowRoot = {
    innerHTML: "",
    getElementById: () => ({ textContent: "", style: {} }),
  };

  const timeline = new ShadowClawDawTimeline();
  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: () => ({ style: {} }),
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  let getProjectCalls = 0;
  const origGetProject = scdaw.getProject.bind(scdaw);
  scdaw.getProject = () => {
    getProjectCalls++;
    return origGetProject();
  };

  try {
    statusbar._sync();
    timeline._updatePlayhead(480);
    assert.equal(
      getProjectCalls,
      0,
      "60fps _sync() and _updatePlayhead() must read scdaw.project.get() directly without cloning via scdaw.getProject()",
    );
  } finally {
    scdaw.getProject = origGetProject;
  }
});

test("shadow-claw-daw-mixer: clicking or releasing track slider/knob does not trigger scdaw.selectTrack", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawMixer } =
    await import("../.agents/scripts/components/shadow-claw-daw-mixer/shadow-claw-daw-mixer.js");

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

test("Performance: shadow-claw-daw-sequencer and shadow-claw-daw-timeline update in-place without rebuilding Shadow DOM on toggle_step", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawSequencer } =
    await import("../.agents/scripts/components/shadow-claw-daw-sequencer.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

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

test("Performance: shadow-claw-daw-editor._syncNotes() pre-indexes step velocities in O(N) and runs < 25ms on 108 bars", async () => {
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");

  const notes = [];
  for (let i = 0; i < 2000; i++) {
    notes.push({
      position: i * 240,
      duration: 240,
      pitch: 48 + (i % 24),
      velocity: 0.8,
    });
  }
  const track = { id: "trk_0", name: "Banjo", notes };
  const numSteps = 108 * 16; // 1,728 steps

  const makeMockCell = (pitch, step) => ({
    dataset: { pitch: String(pitch), step: String(step) },
    classList: { toggle() {} },
  });
  const cells = [];
  for (let p = 36; p <= 72; p++) {
    for (let s = 0; s < 100; s++) {
      cells.push(makeMockCell(p, s));
    }
  }
  const bars = Array.from({ length: numSteps }, () => ({ style: {} }));
  const stalks = Array.from({ length: numSteps }, () => ({
    classList: { toggle() {} },
    title: "",
  }));

  const editor = new ShadowClawDawEditor();
  editor.shadowRoot = {
    getElementById: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".pr-cell") return cells;
      if (sel === ".vel-bar") return bars;
      if (sel === ".vel-stalk") return stalks;
      return [];
    },
  };

  const startMs = performance.now();
  editor._syncNotes(track, numSteps);
  const elapsedMs = performance.now() - startMs;

  assert.ok(
    elapsedMs < 25,
    `Expected _syncNotes on 108 bars / 2,000 notes to run in < 25ms, took ${elapsedMs.toFixed(2)}ms`,
  );
});

test("shadow-claw-daw-timeline: calculateTimelineSeekPpqn maps ruler click/touch X coordinate to snapped PPQN", async () => {
  const { calculateTimelineSeekPpqn } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/calculate-timeline-seek-ppqn.js");

  const rect = { left: 100, width: 400 }; // 4 bars -> 100px per bar
  // Click at 50% (clientX = 300) on 4-bar 4/4 timeline -> Bar 3 (2 * 3840 = 7680 PPQN)
  const barSnap = calculateTimelineSeekPpqn({
    clientX: 300,
    rect,
    lengthBars: 4,
    snapMode: "bar",
    signature: [4, 4],
  });
  assert.equal(barSnap, 7680);

  // Click at 31.25% (clientX = 225 -> 1.25 bars = 5 beats) with beat snap -> 5 * 960 = 4800 PPQN
  const beatSnap = calculateTimelineSeekPpqn({
    clientX: 225,
    rect,
    lengthBars: 4,
    snapMode: "beat",
    signature: [4, 4],
  });
  assert.equal(beatSnap, 4800);

  // Clamped at left/right edges
  assert.equal(
    calculateTimelineSeekPpqn({
      clientX: 50,
      rect,
      lengthBars: 4,
      snapMode: "beat",
      signature: [4, 4],
    }),
    0,
  );
});

test("shadow-claw-daw-transport: calculateBarsAdjustment and parseSignatureString handle clamping, shift-step, and validation", async () => {
  const { calculateBarsAdjustment } =
    await import("../.agents/scripts/components/shadow-claw-daw-transport/calculate-bars-adjustment.js");
  const { parseSignatureString } =
    await import("../.agents/scripts/components/shadow-claw-daw-transport/parse-signature-string.js");
  const { ShadowClawDawTransport } =
    await import("../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js");
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");

  assert.equal(calculateBarsAdjustment(1, 1, false), 2);
  assert.equal(calculateBarsAdjustment(1, -1, false), 1); // clamped at 1
  assert.equal(calculateBarsAdjustment(1, 1, true), 5); // Shift+click adds 4
  assert.equal(calculateBarsAdjustment(510, 1, true), 512); // clamped at 512

  assert.deepEqual(parseSignatureString("3/4"), [3, 4]);
  assert.deepEqual(parseSignatureString("6/8"), [6, 8]);
  assert.deepEqual(parseSignatureString("invalid"), [4, 4]);

  await scdaw.resetProject({ template: "starter" });
  const transport = new ShadowClawDawTransport();
  transport.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  transport.render();

  assert.match(
    transport.shadowRoot.innerHTML,
    /id="bars-dec-btn"[^>]*aria-label=/,
  );
  assert.match(
    transport.shadowRoot.innerHTML,
    /id="bars-input"[^>]*min="1"[^>]*max="512"/,
  );
  assert.match(
    transport.shadowRoot.innerHTML,
    /id="bars-inc-btn"[^>]*aria-label=/,
  );
  assert.match(
    transport.shadowRoot.innerHTML,
    /id="signature-select"[^>]*aria-label="Time signature"/,
  );
});

test("shadow-claw-daw-timeline: renders ARIA end-bar slider, + Bar button, and computes drag bars accurately", async () => {
  const { calculateProjectBarsFromDrag } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/calculate-project-bars-from-drag.js");
  const { ShadowClawDawTimeline } =
    await import("../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");

  assert.equal(
    calculateProjectBarsFromDrag({ startBars: 4, deltaX: 120, pxPerBar: 60 }),
    6,
  );
  assert.equal(
    calculateProjectBarsFromDrag({ startBars: 2, deltaX: -200, pxPerBar: 50 }),
    1,
  );
  assert.equal(
    calculateProjectBarsFromDrag({ startBars: 510, deltaX: 300, pxPerBar: 50 }),
    512,
  );

  await scdaw.resetProject({ template: "starter" });
  const timeline = new ShadowClawDawTimeline();
  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  timeline.render();

  assert.match(
    timeline.shadowRoot.innerHTML,
    /id="timeline-end-handle"[^>]*role="slider"[^>]*aria-valuemin="1"[^>]*aria-valuemax="512"/,
  );
  assert.match(
    timeline.shadowRoot.innerHTML,
    /id="timeline-add-bar-btn"[^>]*aria-label=/,
  );
});

test("shadow-claw-daw-editor & shadow-claw-daw-sequencer: honor signature-aware stepsPerBar (3/4 = 12 steps per bar)", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");
  const { ShadowClawDawSequencer } =
    await import("../.agents/scripts/components/shadow-claw-daw-sequencer.js");

  await scdaw.resetProject({ template: "starter" });
  await scdaw.sendCommand("set_transport", {
    lengthBars: 2,
    signature: [3, 4],
  });

  const editor = new ShadowClawDawEditor();
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();
  assert.equal(editor._renderedNumSteps, 24);

  const seq = new ShadowClawDawSequencer();
  seq.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  seq.render();
  const stepMatches =
    seq.shadowRoot.innerHTML.match(/data-step="(\d+)"/g) || [];
  const maxStep = Math.max(
    ...stepMatches.map((m) => Number(m.match(/data-step="(\d+)"/)[1])),
  );
  assert.equal(maxStep, 23); // 0..23 = 24 steps for 2 bars of 3/4
});

test("shadow-claw-daw-workbench: New Project button (#new-btn) creates a completely blank project while Reset (#reset-btn) restores starter template", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawWorkbench } =
    await import("../.agents/scripts/components/shadow-claw-daw-workbench/shadow-claw-daw-workbench.js");

  await scdaw.resetProject({ template: "basic-beat" });
  assert.ok(
    scdaw.getProject().tracks.length > 0,
    "Precondition: starter project has tracks",
  );

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    removeAttribute() {},
  });

  const wb = new ShadowClawDawWorkbench();
  const dialogCalls = [];
  wb.confirmDialog = async (opts) => {
    dialogCalls.push(opts);
    return true;
  };
  wb.shadowRoot = {
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  };
  wb._attachEventListeners();

  // Clicking New Project (#new-btn) must create a completely blank project (0 tracks)
  const newClick = listeners.get("new-btn")?.click;
  assert.ok(typeof newClick === "function", "#new-btn must bind click handler");
  await newClick();

  const afterNew = scdaw.getProject();
  assert.equal(
    afterNew.tracks.length,
    0,
    "New Project must create a completely blank project with 0 tracks",
  );
  assert.match(
    dialogCalls[0]?.message || "",
    /blank|empty/i,
    "New Project confirmation message should indicate a blank project",
  );

  // Clicking Reset (#reset-btn) must still restore the starter template
  const resetClick = listeners.get("reset-btn")?.click;
  assert.ok(
    typeof resetClick === "function",
    "#reset-btn must bind click handler",
  );
  await resetClick();

  const afterReset = scdaw.getProject();
  assert.ok(
    afterReset.tracks.length > 0,
    "Reset Project must restore the starter template with tracks",
  );
});

test("shadow-claw-daw-editor: chord selector (#add-chord-select) offers all 12 major and 12 minor chords and inserts selected chord notes", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");
  const { CHORD_OPTIONS } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/chord-options.js");
  const { buildChordNotes } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/build-chord-notes.js");

  assert.ok(Array.isArray(CHORD_OPTIONS), "CHORD_OPTIONS must be exported");
  assert.equal(
    CHORD_OPTIONS.length,
    24,
    "Must provide all 12 major and 12 minor chords",
  );

  // Verify triad intervals for C Major and C Minor
  const cMaj = buildChordNotes("C:maj");
  assert.deepEqual(
    cMaj.map((n) => n.pitch),
    [48, 52, 55],
  );
  const cMin = buildChordNotes("C:min");
  assert.deepEqual(
    cMin.map((n) => n.pitch),
    [48, 51, 55],
  );

  await scdaw.resetProject({ template: "empty" });
  await scdaw.sendCommand("set_transport", { lengthBars: 2 });
  const addRes = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Chord Synth",
  });
  const trackId = addRes.trackId;

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    value: "",
  });

  const editor = new ShadowClawDawEditor();
  editor._selectedTrackId = trackId;
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();

  assert.match(
    editor.shadowRoot.innerHTML,
    /<select[^>]+id="add-chord-select"/,
    "Must render #add-chord-select instead of static C Minor button",
  );
  assert.doesNotMatch(
    editor.shadowRoot.innerHTML,
    /id="add-chord-btn"/,
    "Must replace #add-chord-btn with #add-chord-select",
  );
  assert.match(editor.shadowRoot.innerHTML, /C Major/);
  assert.match(editor.shadowRoot.innerHTML, /F# Minor/);
  assert.match(editor.shadowRoot.innerHTML, /B Major/);
  assert.match(editor.shadowRoot.innerHTML, /B Minor/);

  editor._attachEventListeners();
  const onChange = listeners.get("add-chord-select")?.change;
  assert.ok(
    typeof onChange === "function",
    "#add-chord-select must bind change listener",
  );

  const selectTarget = { value: "G:maj" };
  await onChange({ target: selectTarget });
  assert.equal(
    selectTarget.value,
    "",
    "Select should reset to placeholder after inserting chord",
  );

  const track = scdaw.getProject().tracks.find((t) => t.id === trackId);
  assert.deepEqual(
    track.notes.map((n) => n.pitch).sort((a, b) => a - b),
    [55, 59, 62],
    "Selecting G:maj should insert G3, B3, D4 into the track",
  );
});

test("shadow-claw-daw-editor: chord selector inserts chord at current timeline playhead position (e.g. Measure 1 then Measure 2)", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { PPQN } = await import("../.agents/scripts/shadow-claw-daw/ppqn.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");

  await scdaw.resetProject({ template: "empty" });
  await scdaw.sendCommand("set_transport", { lengthBars: 2 });
  const addRes = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Chord Synth",
  });
  const trackId = addRes.trackId;

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    value: "",
  });

  const editor = new ShadowClawDawEditor();
  editor._selectedTrackId = trackId;
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();
  editor._attachEventListeners();

  const onChange = listeners.get("add-chord-select")?.change;
  assert.ok(typeof onChange === "function");

  // Measure 1 (position 0) -> C Minor
  scdaw.seek(0);
  await onChange({ target: { value: "C:min" } });

  // Measure 2 (position PPQN.Bar = 3840 in 4/4) -> C Major
  scdaw.seek(PPQN.Bar);
  await onChange({ target: { value: "C:maj" } });

  const track = scdaw.getProject().tracks.find((t) => t.id === trackId);
  const bar1Notes = track.notes
    .filter((n) => n.position === 0)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);
  const bar2Notes = track.notes
    .filter((n) => n.position === PPQN.Bar)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);

  assert.deepEqual(
    bar1Notes,
    [48, 51, 55],
    "Measure 1 should have C Minor chord at position 0",
  );
  assert.deepEqual(
    bar2Notes,
    [48, 52, 55],
    "Measure 2 should have C Major chord at position PPQN.Bar (3840)",
  );
});

test("shadow-claw-daw-editor & shadow-claw-daw-sequencer: audition note via scdaw.previewNote only when adding a note (toggled === 'on')", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } =
    await import("../.agents/scripts/components/shadow-claw-daw-editor/shadow-claw-daw-editor.js");
  const { ShadowClawDawSequencer } =
    await import("../.agents/scripts/components/shadow-claw-daw-sequencer.js");

  await scdaw.sendCommand("new_project", {
    name: "Audition Test",
    template: "empty",
    clear: true,
  });
  const added = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Lead",
  });
  const trackId = added.trackId;
  scdaw.selectTrack(trackId);

  const previewCalls = [];
  const origPreview = scdaw.previewNote.bind(scdaw);
  scdaw.previewNote = (tId, pitch, vel, dur) => {
    previewCalls.push({ tId, pitch, vel, dur });
    return null;
  };

  try {
    // 1. Piano Roll (.pr-cell) click -> add note (auditions), click again -> remove note (silent)
    const cellClickListeners = [];
    const mockCell = {
      dataset: { pitch: "64", step: "0" },
      addEventListener(type, fn) {
        if (type === "click") cellClickListeners.push(fn);
      },
    };
    const fakeEditor = {
      _selectedTrackId: trackId,
      shadowRoot: {
        getElementById: () => null,
        querySelectorAll: (sel) => (sel === ".pr-cell" ? [mockCell] : []),
        querySelector: () => null,
      },
    };
    ShadowClawDawEditor.prototype._attachEventListeners.call(fakeEditor);
    assert.equal(cellClickListeners.length, 1);

    await cellClickListeners[0]({ preventDefault() {} });
    assert.equal(
      previewCalls.length,
      1,
      "Adding a note in Piano Roll must audition it",
    );
    assert.equal(previewCalls[0].tId, trackId);
    assert.equal(previewCalls[0].pitch, 64);

    await cellClickListeners[0]({ preventDefault() {} });
    assert.equal(
      previewCalls.length,
      1,
      "Removing a note in Piano Roll must NOT audition",
    );

    // 2. Step Sequencer (.seq-cell) click -> add note (auditions), click again -> remove note (silent)
    let gridClickHandler = null;
    const mockGrid = {
      addEventListener(type, fn) {
        if (type === "click") gridClickHandler = fn;
      },
    };
    const fakeSeq = Object.create(ShadowClawDawSequencer.prototype);
    fakeSeq.shadowRoot = {
      innerHTML: "",
      querySelector: (sel) => (sel === ".grid-container" ? mockGrid : null),
      querySelectorAll: () => [],
    };
    fakeSeq.render();
    assert.ok(typeof gridClickHandler === "function");

    const seqCellTarget = {
      closest: (sel) =>
        sel === ".seq-cell"
          ? { dataset: { track: trackId, pitch: "67", step: "4" } }
          : null,
    };
    await gridClickHandler({ target: seqCellTarget });
    assert.equal(
      previewCalls.length,
      2,
      "Adding a note in Step Sequencer must audition it",
    );
    assert.equal(previewCalls[1].pitch, 67);

    await gridClickHandler({ target: seqCellTarget });
    assert.equal(
      previewCalls.length,
      2,
      "Removing a note in Step Sequencer must NOT audition",
    );
  } finally {
    scdaw.previewNote = origPreview;
  }
});

test("shadow-claw-daw-synth: pure helpers, mobile-first @container CSS, BEM, ARIA, and PSG registration", async () => {
  const sections = getSynthSectionsForInstrument("tubular");
  assert.equal(sections.length, 4);
  assert.ok(sections.some((s) => s.id === "ops"));

  assert.equal(
    shouldPreserveSynthDom({
      renderedTrackId: "trk_1",
      targetTrackId: "trk_1",
      renderedInstrument: "synth",
      targetInstrument: "synth",
      renderedSection: "osc",
      targetSection: "osc",
      hasContainer: true,
    }),
    true,
  );
  assert.equal(
    shouldPreserveSynthDom({
      renderedTrackId: "trk_1",
      targetTrackId: "trk_1",
      renderedInstrument: "tubular",
      targetInstrument: "tubular",
      renderedSection: "ops",
      targetSection: "ops",
      renderedAlgorithm: 1,
      targetAlgorithm: 5,
      hasContainer: true,
    }),
    false,
  );

  const svgPath = computeAdsrSvgPath({
    attack: 0.05,
    decay: 0.3,
    sustain: 0.6,
    release: 0.4,
  });
  assert.match(svgPath, /^M\s/);
  assert.equal(typeof ShadowClawDawSynth, "function");

  const synthSrc = await fs.readFile(
    new URL(
      "../.agents/scripts/components/shadow-claw-daw-synth/shadow-claw-daw-synth.js",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(
    synthSrc,
    /@container shadow-claw-daw-synth\s*\(\s*min-width:\s*640px\s*\)/,
  );
  assert.match(synthSrc, /role=["']tablist["']/);
  assert.match(synthSrc, /role=["']tabpanel["']/);
  assert.match(synthSrc, /aria-pressed/);
  assert.match(synthSrc, /scdaw-synth__op-grid/);

  // Verify PSG in browser & devices
  const browser = new ShadowClawDawBrowser();
  assert.ok(browser._getItems().some((i) => i.kind === "psg"));
  const psgChain = getDeviceChainForTrack({
    id: "trk_psg",
    name: "PSG",
    kind: "synth",
    instrument: "psg",
    params: {},
  });
  assert.equal(psgChain[0].type, "psg");
});

test("MIDI Learn UI & Live Redraw (Gaps 1 & 4): transport MIDI dialog, mixer Learn toggle & contextmenu, synth/devices contextmenu, and immediate liveRevision redraw", async () => {
  const { scdaw } =
    await import("../.agents/scripts/shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTransport } =
    await import("../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js");
  const { ShadowClawDawMixer } =
    await import("../.agents/scripts/components/shadow-claw-daw-mixer/shadow-claw-daw-mixer.js");
  const { ShadowClawDawSynth } =
    await import("../.agents/scripts/components/shadow-claw-daw-synth/shadow-claw-daw-synth.js");
  const { ShadowClawDawDevices } =
    await import("../.agents/scripts/components/shadow-claw-daw-devices/shadow-claw-daw-devices.js");

  await scdaw.resetProject({ template: "basic-beat" });
  const tracks = scdaw.getProject().tracks;
  const trk0 = tracks[0];

  const origRaf = globalThis.requestAnimationFrame;
  const origCaf = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  try {
    // 1. <shadow-claw-daw-transport> MIDI dialog exposes Learn UI, live monitor, port filter, soft takeover, and SMC-Mixer preset
    const transportSrc = await fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-transport/shadow-claw-daw-transport.js",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(transportSrc, /id=["']midi-learn-btn["']/);
    assert.match(transportSrc, /id=["']midi-learn-track["']/);
    assert.match(transportSrc, /id=["']midi-learn-param["']/);
    assert.match(transportSrc, /id=["']midi-learn-mode["']/);
    assert.match(transportSrc, /id=["']midi-preset-select["']/);
    assert.match(transportSrc, /id=["']midi-preset-bank["']/);
    assert.match(transportSrc, /id=["']midi-apply-preset-btn["']/);
    assert.match(transportSrc, /id=["']midi-clear-mappings-btn["']/);
    assert.match(transportSrc, /id=["']midi-export-mappings-btn["']/);
    assert.match(transportSrc, /id=["']midi-import-mappings-btn["']/);
    assert.match(transportSrc, /id=["']midi-soft-takeover["']/);
    assert.match(transportSrc, /midi-port-toggle/);
    assert.match(transportSrc, /startMidiLearn/);

    // Verify transport right-click contextmenu on #play-btn arms transport play learn
    const tListeners = new Map();
    const makeTEl = (id) => ({
      id,
      style: {},
      classList: { toggle() {} },
      setAttribute() {},
      getAttribute() {
        return "false";
      },
      addEventListener(type, fn) {
        if (!tListeners.has(id)) tListeners.set(id, {});
        tListeners.get(id)[type] = fn;
      },
      showModal() {},
      close() {},
      innerHTML: "",
    });
    const transport = new ShadowClawDawTransport();
    transport.shadowRoot = {
      innerHTML: "",
      getElementById: (id) => makeTEl(id),
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    transport.render();
    const playCtx = tListeners.get("play-btn")?.contextmenu;
    assert.ok(
      typeof playCtx === "function",
      "Transport #play-btn must support contextmenu MIDI Learn",
    );
    playCtx({ preventDefault() {} });
    assert.equal(scdaw.midi.state.get().learning.active, true);
    assert.equal(scdaw.midi.state.get().learning.target.trackId, "transport");
    assert.equal(scdaw.midi.state.get().learning.target.param, "play");
    scdaw.midi.cancelMidiLearn();

    const bpmCtx = tListeners.get("bpm-input")?.contextmenu;
    assert.ok(
      typeof bpmCtx === "function",
      "Transport #bpm-input must support contextmenu MIDI Learn",
    );
    bpmCtx({ preventDefault() {} });
    assert.equal(scdaw.midi.state.get().learning.target.trackId, "transport");
    assert.equal(scdaw.midi.state.get().learning.target.param, "bpm");
    assert.equal(scdaw.midi.state.get().learning.target.min, 20);
    assert.equal(scdaw.midi.state.get().learning.target.max, 300);
    scdaw.midi.cancelMidiLearn();

    const swingCtx = tListeners.get("swing-input")?.contextmenu;
    assert.ok(
      typeof swingCtx === "function",
      "Transport #swing-input must support contextmenu MIDI Learn",
    );
    swingCtx({ preventDefault() {} });
    assert.equal(scdaw.midi.state.get().learning.target.trackId, "transport");
    assert.equal(scdaw.midi.state.get().learning.target.param, "swing");
    assert.equal(scdaw.midi.state.get().learning.target.max, 0.5);
    scdaw.midi.cancelMidiLearn();

    // 2. <shadow-claw-daw-mixer> Learn mode (#mixer-learn-btn), contextmenu Learn, and immediate liveRevision redraw
    const mixer = new ShadowClawDawMixer();
    const mockVolSlider = {
      dataset: { track: trk0.id },
      value: String(Math.round(trk0.volume * 100)),
      min: "0",
      max: "150",
      _isDragging: false,
      _listeners: {},
      addEventListener(evt, fn) {
        this._listeners[evt] = fn;
      },
    };
    const mockMasterFader = {
      id: "master-fader",
      dataset: {},
      value: String(
        Math.round((scdaw.getProject().master?.volume ?? 0.8) * 100),
      ),
      min: "0",
      max: "100",
      _isDragging: false,
      _listeners: {},
      addEventListener(evt, fn) {
        this._listeners[evt] = fn;
      },
    };
    const mockMuteBtn = {
      dataset: { track: trk0.id },
      classList: { toggle() {} },
      setAttribute() {},
      _listeners: {},
      addEventListener(evt, fn) {
        this._listeners[evt] = fn;
      },
    };
    const mockLearnBtn = {
      classList: { toggle() {} },
      setAttribute() {},
      textContent: "",
      _listeners: {},
      addEventListener(evt, fn) {
        this._listeners[evt] = fn;
      },
    };
    const mockMixerContainer = { dataset: {} };
    const mockStrip = {
      dataset: { track: trk0.id },
      classList: { toggle() {} },
      addEventListener() {},
      querySelector: (sel) => {
        if (sel === ".track-vol") return mockVolSlider;
        if (sel === ".mute-btn") return mockMuteBtn;
        return null;
      },
    };

    mixer.shadowRoot = {
      innerHTML: "",
      getElementById: (id) => {
        if (id === "master-fader") return mockMasterFader;
        if (id === "mixer-learn-btn") return mockLearnBtn;
        return null;
      },
      querySelector: (sel) => {
        if (sel === ".mixer-container") return mockMixerContainer;
        if (sel === `.strip[data-track="${trk0.id}"]`) return mockStrip;
        return null;
      },
      querySelectorAll: (sel) => {
        if (sel === ".track-vol") return [mockVolSlider];
        if (sel === ".mute-btn") return [mockMuteBtn];
        return [];
      },
    };

    mixer.connectedCallback();
    assert.match(mixer.shadowRoot.innerHTML, /id=["']mixer-learn-btn["']/);

    // Live track volume & master volume update immediately without commitLiveTrackParam
    scdaw.setLiveTrackParam(trk0.id, { volume: 1.5 });
    scdaw.setLiveMasterParam({ volume: 0.42 });
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(
      mockVolSlider.value,
      "150",
      "Mixer track volume slider must redraw immediately to 150 from setLiveTrackParam",
    );
    assert.equal(
      mockMasterFader.value,
      "42",
      "Mixer master fader must redraw immediately to 42 from setLiveMasterParam",
    );
    // Reset live gesture state cleanly
    scdaw._liveGestureBaseProject = null;

    // Contextmenu on track volume arms MIDI Learn with 0..1.5
    mockVolSlider._listeners.contextmenu?.({ preventDefault() {} });
    assert.equal(scdaw.midi.state.get().learning.active, true);
    assert.equal(scdaw.midi.state.get().learning.target.param, "volume");
    assert.equal(scdaw.midi.state.get().learning.target.max, 1.5);
    scdaw.midi.cancelMidiLearn();

    // Contextmenu on master fader arms MIDI Learn for master volume 0..1
    mockMasterFader._listeners.contextmenu?.({ preventDefault() {} });
    assert.equal(scdaw.midi.state.get().learning.target.trackId, "master");
    assert.equal(scdaw.midi.state.get().learning.target.max, 1);
    scdaw.midi.cancelMidiLearn();

    // Toggling #mixer-learn-btn and clicking Mute arms toggle learn without toggling mute
    const prevMute = scdaw.getProject().tracks[0].mute;
    mockLearnBtn._listeners.click?.({ stopPropagation() {} });
    mockMuteBtn._listeners.click?.({
      stopPropagation() {},
      preventDefault() {},
      target: mockMuteBtn,
    });
    assert.equal(scdaw.midi.state.get().learning.active, true);
    assert.equal(scdaw.midi.state.get().learning.target.param, "mute");
    assert.equal(scdaw.midi.state.get().learning.target.mode, "toggle");
    assert.equal(scdaw.getProject().tracks[0].mute, prevMute);
    scdaw.midi.cancelMidiLearn();

    mixer.disconnectedCallback();

    // 3. <shadow-claw-daw-synth> & <shadow-claw-daw-devices> support contextmenu MIDI Learn and liveRevision redraw
    const synthSrc = await fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-synth/shadow-claw-daw-synth.js",
        import.meta.url,
      ),
      "utf8",
    );
    const devicesSrc = await fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-devices/shadow-claw-daw-devices.js",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(synthSrc, /liveRevision/);
    assert.match(synthSrc, /contextmenu/);
    assert.match(synthSrc, /startMidiLearn/);
    assert.match(devicesSrc, /liveRevision/);
    assert.match(devicesSrc, /contextmenu/);
    assert.match(devicesSrc, /startMidiLearn/);

    // 4. <shadow-claw-daw-timeline> supports contextmenu MIDI Learn on record-arm, mute, and solo buttons
    const timelineSrc = await fs.readFile(
      new URL(
        "../.agents/scripts/components/shadow-claw-daw-timeline/shadow-claw-daw-timeline.js",
        import.meta.url,
      ),
      "utf8",
    );
    assert.match(timelineSrc, /contextmenu/);
    assert.match(timelineSrc, /startMidiLearn/);
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
    scdaw.midi.cancelMidiLearn();
  }
});
