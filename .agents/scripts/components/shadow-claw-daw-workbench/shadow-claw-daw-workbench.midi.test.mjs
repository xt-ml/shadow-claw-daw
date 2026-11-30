import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { setupWorkbenchMidiKeyboard } from "./setup-workbench-midi-keyboard.js";

test("shadow-claw-daw-workbench: mounts shadow-claw-daw-midi-keyboard", async () => {
  const src = await fs.readFile(
    new URL("./shadow-claw-daw-workbench.js", import.meta.url),
    "utf8",
  );
  assert.match(src, /<shadow-claw-daw-midi-keyboard/);
});

test("shadow-claw-daw-workbench: setupWorkbenchMidiKeyboard routes QWERTY events safely, handles blur/close sync, and disposes cleanly", () => {
  const mkTarget = () => {
    const map = new Map();
    return {
      listeners: map,
      addEventListener(type, fn) {
        if (!map.has(type)) map.set(type, []);
        map.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!map.has(type)) return;
        map.set(
          type,
          map.get(type).filter((f) => f !== fn),
        );
      },
      dispatch(type, event) {
        for (const fn of [...(map.get(type) || [])]) {
          fn(event);
        }
      },
    };
  };

  const windowObj = mkTarget();
  const keysBtnAttrs = { "aria-pressed": "true" };
  const keysBtn = {
    getAttribute: (name) => keysBtnAttrs[name] ?? null,
    setAttribute: (name, val) => {
      keysBtnAttrs[name] = String(val);
    },
  };
  const transport = {
    shadowRoot: {
      getElementById: (id) => (id === "keys-btn" ? keysBtn : null),
    },
  };

  const calls = { down: [], up: [], transient: 0 };
  const kbd = {
    hidden: true,
    handleQwertyKeyDown: (e) => {
      calls.down.push(e);
      return true;
    },
    handleQwertyKeyUp: (e) => {
      calls.up.push(e);
    },
    releaseTransientNotes: () => {
      calls.transient++;
    },
  };

  const shadowRoot = {
    ...mkTarget(),
    getElementById: (id) => (id === "midi-keyboard" ? kbd : null),
    querySelector: (sel) =>
      sel === "shadow-claw-daw-transport" ? transport : null,
  };

  const controller = setupWorkbenchMidiKeyboard({ shadowRoot, windowObj });

  // 1. Ignored while hidden
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    composedPath: () => [{ tagName: "BODY" }],
  });
  assert.equal(calls.down.length, 0);

  // 2. toggle-midi-keyboard opens keyboard
  shadowRoot.dispatch("toggle-midi-keyboard", { detail: { visible: true } });
  assert.equal(kbd.hidden, false);

  // 3. Modifiers, editable targets, and dialogs are ignored
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    ctrlKey: true,
    composedPath: () => [{ tagName: "BODY" }],
  });
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    metaKey: true,
    composedPath: () => [{ tagName: "BODY" }],
  });
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    altKey: true,
    composedPath: () => [{ tagName: "BODY" }],
  });
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    composedPath: () => [{ tagName: "INPUT" }],
  });
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    composedPath: () => [{ tagName: "DIV", isContentEditable: true }],
  });
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    composedPath: () => [{ tagName: "BUTTON" }, { tagName: "DIALOG" }],
  });
  assert.equal(calls.down.length, 0);

  // 4. Valid keydown forwards to kbd.handleQwertyKeyDown
  windowObj.dispatch("keydown", {
    key: "a",
    code: "KeyA",
    composedPath: () => [{ tagName: "BUTTON" }],
  });
  assert.equal(calls.down.length, 1);

  // 5. keyup still forwards even if kbd just became hidden so releases are never dropped
  kbd.hidden = true;
  windowObj.dispatch("keyup", { key: "a", code: "KeyA" });
  assert.equal(calls.up.length, 1);

  // 6. window blur and toggle hidden release transient notes
  windowObj.dispatch("blur", {});
  assert.equal(calls.transient, 1);
  shadowRoot.dispatch("toggle-midi-keyboard", { detail: { visible: false } });
  assert.equal(kbd.hidden, true);
  assert.equal(calls.transient, 2);

  // 7. Keyboard "close" event syncs shadow-claw-daw-transport #keys-btn aria-pressed="false"
  shadowRoot.dispatch("close", { target: kbd });
  assert.equal(keysBtn.getAttribute("aria-pressed"), "false");

  // 8. dispose() removes all window & shadowRoot listeners
  controller.dispose();
  assert.equal(windowObj.listeners.get("keydown").length, 0);
  assert.equal(windowObj.listeners.get("keyup").length, 0);
  assert.equal(windowObj.listeners.get("blur").length, 0);
  assert.equal(shadowRoot.listeners.get("toggle-midi-keyboard").length, 0);
  assert.equal(shadowRoot.listeners.get("close").length, 0);
});
