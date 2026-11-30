import test from "node:test";
import assert from "node:assert/strict";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawMidiKeyboard } from "./shadow-claw-daw-midi-keyboard.js";

test("ShadowClawDawMidiKeyboard", async () => {
  await withBrowserGlobals({}, async () => {
    const swCalls = [];
    const sustainCalls = [];
    let panicCalls = 0;
    const swState = { octave: 4, keyLayout: "ableton" };
    const mockSoftware = {
      octave: 4,
      keyLayout: "ableton",
      state: { get: () => swState },
      setOctave: (o) => swCalls.push(["setOctave", o]),
      setKeyLayout: (l) => swCalls.push(["setKeyLayout", l]),
      noteOn: (p, v) => swCalls.push(["noteOn", p, v]),
      noteOff: (p) => swCalls.push(["noteOff", p]),
      keyDown: (k) => swCalls.push(["keyDown", k]),
      keyUp: (k, opts) => {
        opts?.shouldReleasePitch?.(60);
        swCalls.push(["keyUp", k]);
      },
      isPitchHeldByKey: () => false,
      releaseHeldKeys: (opts) => {
        opts?.shouldReleasePitch?.(60);
        swCalls.push(["releaseHeldKeys"]);
      },
      releaseAll: () => swCalls.push(["releaseAll"]),
      resolveOctaveDelta: (k) => (k === "z" ? -1 : k === "x" ? 1 : 0),
      resolveNotePitch: (k) => (k === "a" ? { pitch: 60 } : null),
    };

    await withPatched(
      scdaw,
      {
        midi: { software: mockSoftware },
        activeLivePitches: { get: () => [60] },
        selectedTrackId: { get: () => "t1" },
        setSustainPedal: (tid, on) => sustainCalls.push([tid, on]),
        panic: () => panicCalls++,
      },
      () => {
        const el = new ShadowClawDawMidiKeyboard();
        const { shadowRoot } = mountMockComponent(el);
        el.connectedCallback();

        // Toolbar buttons: oct-down, oct-up, sustain, layout, panic, hold on/off, close
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("oct-down"),
        });
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("oct-up"),
        });
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("sustain-btn"),
        });
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("layout-btn"),
        });
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("layout-btn"),
        });
        assert.equal(sustainCalls.length, 1);

        // Pointer press, glissando move to another key, release
        const keys = shadowRoot.querySelectorAll(".piano-key");
        shadowRoot.elementFromPoint = () => keys[1];
        shadowRoot.trigger("pointerdown", {
          button: 2,
          target: keys[0],
          pointerId: 1,
        });
        shadowRoot.trigger("pointerdown", {
          button: 0,
          target: keys[0],
          pointerId: 1,
        });
        shadowRoot.trigger("pointermove", {
          pointerId: 1,
          clientX: 20,
          clientY: 20,
          pointerType: "mouse",
          buttons: 1,
        });
        shadowRoot.trigger("pointermove", {
          pointerId: 1,
          clientX: 20,
          clientY: 20,
          pointerType: "mouse",
          buttons: 0,
        });

        // Hold mode: pointerdown latches & unlatches, keydown latches & unlatches, turning hold off releases latched
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("hold-btn"),
        });
        shadowRoot.trigger("pointerdown", {
          button: 0,
          target: keys[0],
          pointerId: 2,
        });
        shadowRoot.trigger("pointerdown", {
          button: 0,
          target: keys[0],
          pointerId: 2,
        });
        shadowRoot.trigger("pointerdown", {
          button: 0,
          target: keys[2],
          pointerId: 2,
        });

        // QWERTY in hold mode & normal mode + octave shift
        assert.equal(el.handleQwertyKeyDown(null), false);
        assert.equal(el.handleQwertyKeyDown({ key: "x", code: "KeyX" }), true);
        assert.equal(el.handleQwertyKeyDown({ key: "a", code: "KeyA" }), true); // latch
        assert.equal(el.handleQwertyKeyDown({ key: "a", code: "KeyA" }), true); // unlatch
        assert.equal(
          el.handleQwertyKeyDown({ key: "9", code: "Digit9" }),
          false,
        );

        // Keyboard navigation & Enter/Space on piano keys in hold mode
        shadowRoot.trigger("keydown", { key: "ArrowRight", target: keys[0] });
        shadowRoot.trigger("keydown", { key: "ArrowLeft", target: keys[1] });
        shadowRoot.trigger("keydown", { key: "Enter", target: keys[0] });
        shadowRoot.trigger("keydown", { key: "Enter", target: keys[0] });

        // Turn hold mode off
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("hold-btn"),
        });
        // Normal mode QWERTY keyDown/keyUp & key Enter/keyup
        assert.equal(el.handleQwertyKeyDown({ key: "a", code: "KeyA" }), true);
        el.handleQwertyKeyUp({ key: "a", code: "KeyA" });
        shadowRoot.trigger("keydown", { key: " ", target: keys[0] });
        shadowRoot.trigger("keyup", { key: " ", target: keys[0] });

        // Panic & Close
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("panic-btn"),
        });
        assert.equal(panicCalls, 1);
        let closed = false;
        el.addEventListener("close", () => {
          closed = true;
        });
        shadowRoot.trigger("click", {
          target: shadowRoot.getElementById("close-btn"),
        });
        assert.equal(closed, true);

        el.disconnectedCallback();
      },
    );
  });
});
