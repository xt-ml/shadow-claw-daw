import test from "node:test";
import assert from "node:assert/strict";
import { createMockShadowRoot } from "../../../../test/helpers/mock-dom.mjs";
import { setupWorkbenchMidiKeyboard } from "./setup-workbench-midi-keyboard.js";

test("setupWorkbenchMidiKeyboard", () => {
  const sr = createMockShadowRoot();
  sr.innerHTML = `<shadow-claw-daw-transport></shadow-claw-daw-transport><shadow-claw-daw-midi-keyboard id="midi-keyboard" hidden></shadow-claw-daw-midi-keyboard>`;
  const kbd = sr.getElementById("midi-keyboard");
  const transport = sr.querySelector("shadow-claw-daw-transport");
  const tSr = createMockShadowRoot();
  tSr.innerHTML = `<button id="keys-btn" aria-pressed="true"></button>`;
  transport.shadowRoot = tSr;

  const winListeners = new Map();
  const fakeWin = {
    addEventListener(t, f) {
      if (!winListeners.has(t)) winListeners.set(t, []);
      winListeners.get(t).push(f);
    },
    removeEventListener(t, f) {
      const a = winListeners.get(t);
      if (a) a.splice(a.indexOf(f), 1);
    },
    emit(t, e) {
      for (const f of [...(winListeners.get(t) || [])]) f(e);
    },
  };
  const swCalls = [];
  const software = {
    keyDown: (k) => swCalls.push(["down", k]),
    keyUp: (k) => swCalls.push(["up", k]),
    releaseHeldKeys: () => swCalls.push(["release"]),
  };

  const kbCtrl = setupWorkbenchMidiKeyboard({
    shadowRoot: sr,
    windowObj: fakeWin,
    software,
  });
  // Hidden keyboard ignores keydown
  fakeWin.emit("keydown", { key: "a", code: "KeyA" });
  assert.equal(swCalls.length, 0);

  // Toggle visible -> software fallback path
  sr.trigger("toggle-midi-keyboard", { detail: { visible: true } });
  assert.equal(kbd.hidden, false);
  fakeWin.emit("keydown", { key: "a", code: "KeyA" });
  fakeWin.emit("keyup", { key: "a", code: "KeyA" });
  fakeWin.emit("blur", {});
  sr.trigger("toggle-midi-keyboard", { detail: { visible: false } });
  assert.ok(swCalls.some(([t]) => t === "down"));
  assert.ok(swCalls.some(([t]) => t === "up"));
  assert.ok(swCalls.some(([t]) => t === "release"));

  // Now with custom methods on kbd element
  const kbdCalls = [];
  kbd.handleQwertyKeyDown = (e) => kbdCalls.push(["kd", e.key]);
  kbd.handleQwertyKeyUp = (e) => kbdCalls.push(["ku", e.key]);
  kbd.releaseTransientNotes = () => kbdCalls.push(["rel"]);
  sr.trigger("toggle-midi-keyboard", { detail: { visible: true } });
  fakeWin.emit("keydown", { key: "s", code: "KeyS" });
  fakeWin.emit("keyup", { key: "s", code: "KeyS" });
  fakeWin.emit("blur", {});
  sr.trigger("toggle-midi-keyboard", { detail: { visible: false } });
  sr.trigger("close", { target: kbd });
  assert.equal(
    tSr.getElementById("keys-btn").getAttribute("aria-pressed"),
    "false",
  );
  assert.ok(kbdCalls.length >= 4);
  kbCtrl.dispose();
});
