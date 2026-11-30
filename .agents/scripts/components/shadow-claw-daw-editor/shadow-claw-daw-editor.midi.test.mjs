import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { pitchToPianoRollRow } from "./pitch-to-piano-roll-row.js";
import { pianoRollRowToPitch } from "./piano-roll-row-to-pitch.js";
import { resolvePianoRollKeyFromPoint } from "./resolve-piano-roll-key-from-point.js";
import { setupPianoRollKeyAudition } from "./setup-piano-roll-key-audition.js";

function createMockKey({ selector, pitch }) {
  const attrs = { "aria-pressed": "false" };
  const capturedPointers = [];
  const el = {
    dataset: { pitch: String(pitch) },
    capturedPointers,
    getAttribute(name) {
      return attrs[name] ?? null;
    },
    setAttribute(name, val) {
      attrs[name] = String(val);
    },
    setPointerCapture(pointerId) {
      capturedPointers.push(pointerId);
    },
    closest(sel) {
      return sel === selector ? el : null;
    },
  };
  return el;
}

function createMockShadowRoot({ keys, hitTest }) {
  const listeners = new Map();
  const root = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event) {
      for (const fn of listeners.get(type) || []) {
        fn(event);
      }
    },
    querySelectorAll(sel) {
      if (sel === ".piano-key" || sel === ".pr-key[data-pitch]") return keys;
      return [];
    },
    contains(el) {
      return keys.includes(el);
    },
    elementFromPoint(x, y) {
      return hitTest(x, y);
    },
  };
  return root;
}

test("shadow-claw-daw-editor: supports all MIDI octaves (0..127) without clamping and renders full range", async () => {
  const rowB6 = pitchToPianoRollRow(95);
  assert.equal(pianoRollRowToPitch(rowB6), 95);
  const rowC_1 = pitchToPianoRollRow(0);
  assert.equal(pianoRollRowToPitch(rowC_1), 0);
  const rowG9 = pitchToPianoRollRow(127);
  assert.equal(pianoRollRowToPitch(rowG9), 127);

  const src = await fs.readFile(
    new URL("./shadow-claw-daw-editor.js", import.meta.url),
    "utf8",
  );
  assert.match(
    src,
    /for\s*\(\s*let\s+pitch\s*=\s*MAX_PITCH;\s*pitch\s*>=\s*MIN_PITCH;\s*pitch--\s*\)/,
  );
});

test("shadow-claw-daw-editor: Piano Roll .pr-key audition supports drag glissando, click deduplication, keyboard activation, and CSS rules", async () => {
  const key60 = createMockKey({ selector: ".pr-key[data-pitch]", pitch: 60 });
  const key62 = createMockKey({ selector: ".pr-key[data-pitch]", pitch: 62 });
  const key64 = createMockKey({ selector: ".pr-key[data-pitch]", pitch: 64 });
  const keys = [key60, key62, key64];

  const hitByY = (y) => {
    if (y >= 0 && y < 22) return key60;
    if (y >= 22 && y < 44) return key62;
    if (y >= 44 && y < 66) return key64;
    return null;
  };

  const root = createMockShadowRoot({ keys, hitTest: (_x, y) => hitByY(y) });
  const gridListeners = new Map();
  const gridArea = {
    addEventListener(type, fn) {
      if (!gridListeners.has(type)) gridListeners.set(type, []);
      gridListeners.get(type).push(fn);
    },
    dispatch(type, event) {
      for (const fn of gridListeners.get(type) || []) {
        fn(event);
      }
    },
  };

  assert.equal(resolvePianoRollKeyFromPoint(root, 10, 10), key60);
  assert.equal(resolvePianoRollKeyFromPoint(root, 10, 100), null);

  const previews = [];
  let activeTrackId = "trk_synth_1";
  setupPianoRollKeyAudition(gridArea, {
    root,
    getTrackId: () => activeTrackId,
    previewNote: (trackId, pitch, velocity, duration) => {
      previews.push({ trackId, pitch, velocity, duration });
    },
  });

  // 1. Single pointer click -> auditions ONCE on pointerdown, trailing click suppressed
  gridArea.dispatch("pointerdown", {
    pointerId: 1,
    button: 0,
    target: key60,
    clientX: 10,
    clientY: 10,
  });
  assert.deepEqual(key60.capturedPointers, [1]);
  assert.equal(key60.getAttribute("aria-pressed"), "true");
  gridArea.dispatch("pointerup", { pointerId: 1 });
  assert.equal(key60.getAttribute("aria-pressed"), "false");
  gridArea.dispatch("click", { target: key60, preventDefault() {} });
  assert.deepEqual(previews, [
    { trackId: "trk_synth_1", pitch: 60, velocity: 0.85, duration: 240 },
  ]);

  // 2. Drag glissando across keys -> C4 -> C4 (no dup) -> D4 -> outside -> E4 -> up
  previews.length = 0;
  gridArea.dispatch("pointerdown", {
    pointerId: 2,
    button: 0,
    target: key60,
    clientX: 10,
    clientY: 10,
  });
  gridArea.dispatch("pointermove", {
    pointerId: 2,
    pointerType: "touch",
    clientX: 12,
    clientY: 12,
  });
  assert.equal(previews.length, 1);

  gridArea.dispatch("pointermove", {
    pointerId: 2,
    pointerType: "touch",
    clientX: 12,
    clientY: 30,
  });
  assert.equal(key60.getAttribute("aria-pressed"), "false");
  assert.equal(key62.getAttribute("aria-pressed"), "true");
  assert.equal(previews.length, 2);
  assert.equal(previews[1].pitch, 62);

  gridArea.dispatch("pointermove", {
    pointerId: 2,
    pointerType: "touch",
    clientX: 12,
    clientY: 120,
  });
  assert.equal(key62.getAttribute("aria-pressed"), "false");
  assert.equal(previews.length, 2);

  gridArea.dispatch("pointermove", {
    pointerId: 2,
    pointerType: "touch",
    clientX: 12,
    clientY: 50,
  });
  assert.equal(key64.getAttribute("aria-pressed"), "true");
  assert.equal(previews.length, 3);
  assert.equal(previews[2].pitch, 64);

  gridArea.dispatch("pointerup", { pointerId: 2 });
  assert.equal(key64.getAttribute("aria-pressed"), "false");

  // 3. After dragging C4 -> D4 and releasing on D4, a subsequent programmatic / screen-reader click on C4 still auditions C4
  previews.length = 0;
  gridArea.dispatch("pointerdown", {
    pointerId: 3,
    button: 0,
    target: key60,
    clientX: 10,
    clientY: 10,
  });
  gridArea.dispatch("pointermove", {
    pointerId: 3,
    pointerType: "mouse",
    buttons: 1,
    clientX: 10,
    clientY: 30,
  });
  gridArea.dispatch("pointerup", { pointerId: 3 });
  gridArea.dispatch("click", { target: key60, preventDefault() {} });
  assert.deepEqual(
    previews.map((p) => p.pitch),
    [60, 62, 60],
  );

  // 4. Keyboard Enter and Space audition
  previews.length = 0;
  gridArea.dispatch("keydown", {
    key: "Enter",
    target: key62,
    preventDefault() {},
  });
  gridArea.dispatch("keydown", {
    key: " ",
    target: key64,
    preventDefault() {},
  });
  assert.deepEqual(
    previews.map((p) => p.pitch),
    [62, 64],
  );

  // 5. Non-primary button ignored; lostpointercapture / pointercancel / mouse buttons=0 clear aria-pressed
  previews.length = 0;
  gridArea.dispatch("pointerdown", {
    pointerId: 4,
    button: 2,
    target: key60,
    clientX: 10,
    clientY: 10,
  });
  assert.equal(previews.length, 0);

  gridArea.dispatch("pointerdown", {
    pointerId: 5,
    button: 0,
    target: key60,
    clientX: 10,
    clientY: 10,
  });
  assert.equal(key60.getAttribute("aria-pressed"), "true");
  gridArea.dispatch("pointercancel", { pointerId: 5 });
  assert.equal(key60.getAttribute("aria-pressed"), "false");

  gridArea.dispatch("pointerdown", {
    pointerId: 6,
    button: 0,
    target: key62,
    clientX: 10,
    clientY: 30,
  });
  assert.equal(key62.getAttribute("aria-pressed"), "true");
  gridArea.dispatch("lostpointercapture", { pointerId: 6 });
  assert.equal(key62.getAttribute("aria-pressed"), "false");

  gridArea.dispatch("pointerdown", {
    pointerId: 7,
    button: 0,
    target: key64,
    clientX: 10,
    clientY: 50,
  });
  assert.equal(key64.getAttribute("aria-pressed"), "true");
  gridArea.dispatch("pointermove", {
    pointerId: 7,
    pointerType: "mouse",
    buttons: 0,
    clientX: 10,
    clientY: 30,
  });
  assert.equal(key64.getAttribute("aria-pressed"), "false");
  assert.equal(key62.getAttribute("aria-pressed"), "false");

  // 6. CSS checks
  const editorSrc = await fs.readFile(
    new URL("./shadow-claw-daw-editor.js", import.meta.url),
    "utf8",
  );
  assert.match(
    editorSrc,
    /\.pr-key\s*\{[^}]*-webkit-user-select:\s*none;\s*\n\s*user-select:\s*none;/,
  );
  assert.match(
    editorSrc,
    /\.pr-key\[data-pitch\]\s*\{[^}]*cursor:\s*pointer;[^}]*touch-action:\s*none;/,
  );
});
