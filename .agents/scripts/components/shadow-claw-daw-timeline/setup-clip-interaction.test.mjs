import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { setupClipInteraction } from "./setup-clip-interaction.js";

test("setupClipInteraction", async () => {
  // Null guards
  setupClipInteraction({ clipEl: null })();

  const updates = [];
  const fades = [];
  const splits = [];
  let removes = 0;
  let dupes = 0;
  let mutes = 0;

  const laneEl = createMockElement("div", { class: "scdaw-timeline__lane" });
  laneEl.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 400,
    height: 48,
    right: 400,
    bottom: 48,
  });

  const clipEl = createMockElement("div", {
    class: "scdaw-timeline__clip--audio",
  });
  clipEl.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    right: 100,
    bottom: 40,
  });
  const fadeInH = createMockElement("div", {
    class: "scdaw-timeline__fade-handle--in",
  });
  const fadeOutH = createMockElement("div", {
    class: "scdaw-timeline__fade-handle--out",
  });
  const leftH = createMockElement("div", {
    class: "scdaw-timeline__clip-handle--left",
  });
  const rightH = createMockElement("div", {
    class: "scdaw-timeline__clip-handle--right",
  });
  clipEl.appendChild(fadeInH);
  clipEl.appendChild(fadeOutH);
  clipEl.appendChild(leftH);
  clipEl.appendChild(rightH);
  clipEl.setPointerCapture = () => {
    throw new Error("cap");
  };
  clipEl.releasePointerCapture = () => {
    throw new Error("rel");
  };

  const clip = {
    id: "c1",
    name: "Vox",
    time: 2,
    duration: 4,
    offset: 0,
    fadeIn: 0.2,
    fadeOut: 0.2,
  };
  const cleanup = setupClipInteraction({
    clipEl,
    laneEl,
    clip,
    trackId: "t1",
    totalBeats: 16,
    bpm: 120,
    snapMode: "bar",
    beatsPerBar: 4,
    onUpdate: (p) => updates.push(p),
    onRemove: () => removes++,
    onSplit: (b) => splits.push(b),
    onDuplicate: () => dupes++,
    onFadeChange: (f) => fades.push(f),
    onMuteToggle: () => mutes++,
    getPlayheadBeat: () => 3.5,
  });

  // Non-left button & move/up before down
  clipEl.trigger("pointerdown", { button: 2, clientX: 0 });
  clipEl.trigger("pointermove", { clientX: 50 });
  clipEl.trigger("pointerup", { clientX: 50 });

  // Move clip
  clipEl.trigger("pointerdown", {
    button: 0,
    clientX: 0,
    target: clipEl,
    pointerId: 1,
  });
  clipEl.trigger("pointermove", { clientX: 1, pointerId: 1 }); // < 2px
  clipEl.trigger("pointermove", { clientX: 100, pointerId: 1 });
  clipEl.trigger("pointerup", { clientX: 100, pointerId: 1 });

  // Resize right
  clipEl.trigger("pointerdown", {
    button: 0,
    clientX: 100,
    target: rightH,
    pointerId: 2,
  });
  clipEl.trigger("pointermove", { clientX: 150, pointerId: 2 });
  clipEl.trigger("pointerup", { clientX: 150, pointerId: 2 });

  // Resize left
  clipEl.trigger("pointerdown", {
    button: 0,
    clientX: 50,
    target: leftH,
    pointerId: 3,
  });
  clipEl.trigger("pointermove", { clientX: 75, pointerId: 3 });
  clipEl.trigger("pointerup", { clientX: 75, pointerId: 3 });

  // Fade-in drag
  clipEl.trigger("pointerdown", {
    button: 0,
    clientX: 0,
    target: fadeInH,
    pointerId: 4,
  });
  clipEl.trigger("pointermove", { clientX: 25, pointerId: 4 });
  clipEl.trigger("pointerup", { clientX: 25, pointerId: 4 });

  // Fade-out drag
  clipEl.trigger("pointerdown", {
    button: 0,
    clientX: 100,
    target: fadeOutH,
    pointerId: 5,
  });
  clipEl.trigger("pointermove", { clientX: 75, pointerId: 5 });
  clipEl.trigger("pointercancel", { clientX: 75, pointerId: 5 });

  assert.ok(updates.length >= 2);
  assert.equal(fades.length, 2);

  // Keyboard: Delete, S (split at playhead), D (duplicate), M (mute)
  clipEl.trigger("keydown", { key: "Delete" });
  assert.equal(removes, 1);
  clipEl.trigger("keydown", { key: "s" });
  assert.deepEqual(splits, [3.5]);
  clipEl.trigger("keydown", { key: "d" });
  assert.equal(dupes, 1);
  clipEl.trigger("keydown", { key: "m" });
  assert.equal(mutes, 1);

  // Keyboard on fade handles
  clipEl.trigger("keydown", { key: "ArrowRight", target: fadeInH });
  clipEl.trigger("keydown", {
    key: "ArrowLeft",
    shiftKey: true,
    target: fadeInH,
  });
  clipEl.trigger("keydown", { key: "ArrowLeft", target: fadeOutH });
  clipEl.trigger("keydown", { key: "ArrowRight", target: fadeOutH });
  clipEl.trigger("keydown", { key: "Escape", target: fadeOutH });

  // Keyboard on left & right trim handles
  clipEl.trigger("keydown", { key: "ArrowRight", target: leftH });
  clipEl.trigger("keydown", {
    key: "ArrowLeft",
    shiftKey: true,
    target: leftH,
  });
  clipEl.trigger("keydown", { key: "Escape", target: leftH });
  clipEl.trigger("keydown", { key: "ArrowRight", target: rightH });
  clipEl.trigger("keydown", {
    key: "ArrowLeft",
    shiftKey: true,
    target: rightH,
  });
  clipEl.trigger("keydown", { key: "Escape", target: rightH });

  // Keyboard nudge move & resize
  clipEl.trigger("keydown", { key: "ArrowRight", target: clipEl });
  clipEl.trigger("keydown", {
    key: "ArrowRight",
    altKey: true,
    target: clipEl,
  });
  cleanup();

  // Fallback onRemove -> scdaw.sendCommand and midpoint split + fallback widths
  const sent = [];
  await withPatched(scdaw, { sendCommand: (c, a) => sent.push([c, a]) }, () => {
    const clipEl2 = createMockElement("div");
    clipEl2.getBoundingClientRect = () => ({ width: 0 });
    const cleanup2 = setupClipInteraction({
      clipEl: clipEl2,
      laneEl: null,
      clip: { id: "c2", time: 0, duration: 4 },
      trackId: "t1",
      snapMode: "off",
      onSplit: (b) => splits.push(b),
    });
    clipEl2.trigger("keydown", { key: "Backspace" });
    clipEl2.trigger("keydown", { key: "s" }); // midpoint = 2
    cleanup2();
  });
  assert.ok(sent.some(([c]) => c === "remove_audio_clip"));
  assert.ok(splits.includes(2));
});
