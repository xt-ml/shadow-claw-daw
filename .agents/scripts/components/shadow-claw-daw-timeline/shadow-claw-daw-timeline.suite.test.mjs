import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { computeTimelineTicks } from "./compute-timeline-ticks.js";
import { calculateClipDragPosition } from "./calculate-clip-drag-position.js";
import { calculateClipResize } from "./calculate-clip-resize.js";
import { calculateClipKeyboardNudge } from "./calculate-clip-keyboard-nudge.js";
import { setupClipInteraction } from "./setup-clip-interaction.js";
import { calculateTrackReorderIndex } from "./calculate-track-reorder-index.js";
import { setupTrackReorderInteraction } from "./setup-track-reorder-interaction.js";
import { shouldPreserveMixerDom } from "../shadow-claw-daw-mixer/should-preserve-mixer-dom.js";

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

test("shadow-claw-daw-timeline & shadow-claw-daw-mixer: clicking M (Mute) and S (Solo) buttons toggles track mute and solo state on and off", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline.js");
  const { ShadowClawDawMixer } =
    await import("../shadow-claw-daw-mixer/shadow-claw-daw-mixer.js");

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

test("shadow-claw-daw-timeline: renders audio tracks, audio clips, and toggles automation lanes with ARIA compliance", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline.js");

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
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline.js");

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

test("Performance: shadow-claw-daw-timeline, shadow-claw-daw-sequencer (hidden), and shadow-claw-daw-editor skip DOM rebuilds when only track volume/pan/params change", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline.js");
  const { ShadowClawDawSequencer } =
    await import("../shadow-claw-daw-sequencer.js");
  const { ShadowClawDawEditor } =
    await import("../shadow-claw-daw-editor/shadow-claw-daw-editor.js");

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

test("shadow-claw-daw-timeline: calculateTimelineSeekPpqn maps ruler click/touch X coordinate to snapped PPQN", async () => {
  const { calculateTimelineSeekPpqn } =
    await import("./calculate-timeline-seek-ppqn.js");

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

test("shadow-claw-daw-timeline: renders ARIA end-bar slider, + Bar button, and computes drag bars accurately", async () => {
  const { calculateProjectBarsFromDrag } =
    await import("./calculate-project-bars-from-drag.js");
  const { ShadowClawDawTimeline } =
    await import("./shadow-claw-daw-timeline.js");
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");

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
