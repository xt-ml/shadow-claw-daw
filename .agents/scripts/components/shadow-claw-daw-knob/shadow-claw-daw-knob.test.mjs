import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createMockShadowRoot } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { ShadowClawDawKnob } from "./shadow-claw-daw-knob.js";

describe("shadow-claw-daw-knob", () => {
  it("ShadowClawDawKnob lifecycle, attributes, pointer/wheel/dblclick/keyboard events, and edge guards", () => {
    assert.deepEqual(ShadowClawDawKnob.observedAttributes, [
      "value",
      "min",
      "max",
      "scaling",
      "unit",
      "label",
      "default",
    ]);

    // Constructor with attachShadow present
    const origAttach = ShadowClawDawKnob.prototype.attachShadow;
    let attached = false;
    ShadowClawDawKnob.prototype.attachShadow = function () {
      attached = true;
      return createMockShadowRoot();
    };
    const withShadowCtor = new ShadowClawDawKnob();
    assert.equal(attached, true);
    ShadowClawDawKnob.prototype.attachShadow = origAttach;
    assert.ok(withShadowCtor);

    // Guards when shadowRoot is null
    const unmounted = new ShadowClawDawKnob();
    unmounted.shadowRoot = null;
    unmounted.render();
    unmounted._updateVisuals();
    unmounted._attachListeners();
    unmounted.disconnectedCallback();

    // Mounted knob
    const knobEl = new ShadowClawDawKnob();
    const { shadowRoot } = mountMockComponent(knobEl);
    knobEl.setAttribute("min", "20");
    knobEl.setAttribute("max", "20000");
    knobEl.setAttribute("scaling", "exponential");
    knobEl.setAttribute("unit", "Hz");
    knobEl.setAttribute("label", "Cutoff");
    knobEl.setAttribute("default", "1000");
    knobEl.setAttribute("value", "500");

    knobEl.connectedCallback();
    assert.equal(knobEl.value, 500);
    assert.ok(shadowRoot.innerHTML.includes("Cutoff"));

    // attributeChangedCallback
    knobEl.setAttribute("value", "1200");
    knobEl.attributeChangedCallback();
    assert.equal(knobEl.value, 1200);
    assert.equal(shadowRoot.getElementById("val-text").textContent, "1200 Hz");

    // Listen to dispatched events
    const events = [];
    for (const type of ["input", "change", "reset"]) {
      knobEl.addEventListener(type, (e) =>
        events.push({ type, value: e.detail?.value }),
      );
    }

    const innerKnob = shadowRoot.getElementById("knob");
    assert.ok(innerKnob);

    // Pointer drag: emits input (not change) during drag, then change on commit
    innerKnob.trigger("pointerdown", { clientY: 100, pointerId: 1 });
    innerKnob.trigger("pointermove", { clientY: 60 });
    assert.ok(events.some((e) => e.type === "input"));
    assert.equal(
      events.some((e) => e.type === "change"),
      false,
    );
    innerKnob.trigger("pointerup", { pointerId: 1 });
    assert.ok(events.some((e) => e.type === "change"));

    // Wheel: not dragging -> emits both input and change
    events.length = 0;
    innerKnob.trigger("wheel", { deltaY: -120 });
    assert.ok(events.some((e) => e.type === "input"));
    assert.ok(events.some((e) => e.type === "change"));

    // Dblclick: emits reset and change
    events.length = 0;
    innerKnob.trigger("dblclick");
    assert.equal(knobEl.value, 1000);
    assert.ok(events.some((e) => e.type === "reset"));
    assert.ok(events.some((e) => e.type === "change"));

    // Keyboard: ArrowUp, ArrowRight+shift, ArrowDown, ArrowLeft, Home, End, ignored key
    events.length = 0;
    innerKnob.trigger("keydown", { key: "ArrowUp", shiftKey: false });
    innerKnob.trigger("keydown", { key: "ArrowRight", shiftKey: true });
    innerKnob.trigger("keydown", { key: "ArrowDown", shiftKey: false });
    innerKnob.trigger("keydown", { key: "ArrowLeft", shiftKey: false });
    innerKnob.trigger("keydown", { key: "Home" });
    assert.ok(Math.abs(knobEl.value - 20) < 0.01);
    innerKnob.trigger("keydown", { key: "End" });
    assert.ok(Math.abs(knobEl.value - 20000) < 0.01);
    const countBeforeIgnored = events.length;
    innerKnob.trigger("keydown", { key: "Escape" });
    assert.equal(events.length, countBeforeIgnored);

    // Re-attaching listeners cleans up previous and handles missing #knob / missing sub-elements
    knobEl._attachListeners();
    knobEl.disconnectedCallback();

    shadowRoot.innerHTML = "<div>empty</div>";
    knobEl._attachListeners();
    knobEl._updateVisuals();

    // Default attributes fallback (no attributes set)
    const bareKnob = new ShadowClawDawKnob();
    mountMockComponent(bareKnob);
    bareKnob.connectedCallback();
    assert.equal(bareKnob.min, 0);
    assert.equal(bareKnob.max, 1);
    assert.equal(bareKnob.label, "");
  });
});
