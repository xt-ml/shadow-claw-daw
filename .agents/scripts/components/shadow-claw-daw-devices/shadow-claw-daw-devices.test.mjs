import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { createMockShadowRoot } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { createScdawRestorer } from "../../../../test/helpers/create-scdaw-restorer.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawDevices } from "./shadow-claw-daw-devices.js";

describe("shadow-claw-daw-devices", () => {
  let restoreScdaw;
  beforeEach(() => {
    restoreScdaw = createScdawRestorer();
  });
  afterEach(() => {
    restoreScdaw();
  });

  it("ShadowClawDawDevices renders, syncs in-place, handles knob input/change/reset/contextmenu, remove, and reset-track", async () => {
    // Constructor with attachShadow present
    const origAttach = ShadowClawDawDevices.prototype.attachShadow;
    let attached = false;
    ShadowClawDawDevices.prototype.attachShadow = function () {
      attached = true;
      return createMockShadowRoot();
    };
    new ShadowClawDawDevices();
    assert.equal(attached, true);
    ShadowClawDawDevices.prototype.attachShadow = origAttach;

    // Guards when shadowRoot is null
    const unmounted = new ShadowClawDawDevices();
    unmounted.shadowRoot = null;
    unmounted.render();
    unmounted._syncDevices(null, []);
    unmounted.disconnectedCallback();

    const commands = [];
    const liveParams = [];
    const committed = [];
    const midiLearns = [];

    scdaw.sendCommand = async (cmd, args) => {
      commands.push({ cmd, args });
      return { ok: true };
    };
    scdaw.setLiveTrackParam = (trackId, patch) => {
      liveParams.push({ trackId, patch });
    };
    scdaw.commitLiveTrackParam = (trackId) => {
      committed.push(trackId);
    };
    if (scdaw.midi) {
      scdaw.midi.startMidiLearn = (opts) => midiLearns.push(opts);
    }

    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [
        {
          id: "t1",
          name: "Lead",
          kind: "synth",
          instrument: "808",
          params: { decay: 1.2, drive: 0.3 },
          midiFx: [{ id: "m1", type: "pitch", semitones: 0 }],
          fx: [
            { id: "f1", type: "delay", wet: 0.3 },
            { type: "reverb", wet: 0.25 },
          ],
        },
        {
          id: "t2",
          name: "Empty",
          kind: "audio",
          instrument: "none",
        },
      ],
    });
    scdaw.selectedTrackId.set("t1");

    const devices = new ShadowClawDawDevices();
    const { shadowRoot } = mountMockComponent(devices);
    devices.connectedCallback();

    assert.ok(shadowRoot.innerHTML.includes("808 Sub Bass"));

    // Link parsed knobs to their cards for closest() & card.querySelectorAll() in mock DOM
    const cards = shadowRoot.querySelectorAll(".scdaw-devices__card");
    const knobs = shadowRoot.querySelectorAll("shadow-claw-daw-knob");
    assert.equal(cards.length, 4);
    assert.ok(knobs.length > 0);

    // Map: card 0 = midi-fx (pitch: 1 knob), card 1 = instrument (808: 4 knobs), card 2 = delay (4 knobs), card 3 = reverb (3 knobs)
    const midiKnob = knobs[0];
    const instKnob = knobs[1];
    const fxKnob = knobs[5];
    const fxNoIdKnob = knobs[9];

    midiKnob.parentElement = cards[0];
    cards[0].appendChild(midiKnob);
    instKnob.parentElement = cards[1];
    cards[1].appendChild(instKnob);
    fxKnob.parentElement = cards[2];
    cards[2].appendChild(fxKnob);
    fxNoIdKnob.parentElement = cards[3];
    cards[3].appendChild(fxNoIdKnob);

    // Trigger in-place _syncDevices via reactive project update (same track & chain, updated track name & param)
    const draggingKnob = knobs[2];
    draggingKnob.parentElement = cards[1];
    draggingKnob._isDragging = true;
    cards[1].appendChild(draggingKnob);

    const noParamKnob = createMockElement("shadow-claw-daw-knob");
    cards[1].appendChild(noParamKnob);

    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [
        {
          id: "t1",
          name: "Lead Renamed",
          kind: "synth",
          instrument: "808",
          params: { decay: 2.5, drive: 0.9 },
          midiFx: [{ id: "m1", type: "pitch", semitones: 3 }],
          fx: [
            { id: "f1", type: "delay", wet: 0.5 },
            { type: "reverb", wet: 0.4 },
          ],
        },
        {
          id: "t2",
          name: "Empty",
          kind: "audio",
          instrument: "none",
        },
      ],
    });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(instKnob.value, 2.5);
    assert.notEqual(draggingKnob.value, 0.9); // skipped while dragging

    // Direct _syncDevices call with null track and extra card (dev missing)
    devices._syncDevices(null, []);

    // Restore _selectedTrackId for event testing
    devices._selectedTrackId = "t1";

    // Knob input: instrument calls setLiveTrackParam; fx does not
    instKnob.trigger("input", { detail: { value: 3.0 } });
    assert.equal(liveParams.length, 1);
    fxKnob.trigger("input", { detail: { value: 0.6 } });
    assert.equal(liveParams.length, 1);

    // Knob change: instrument with commitLiveTrackParam
    instKnob.trigger("change", { detail: { value: 3.1 } });
    assert.equal(committed.length, 1);

    // Knob change: instrument without commitLiveTrackParam -> falls back to sendCommand("set_track")
    const savedCommit = scdaw.commitLiveTrackParam;
    scdaw.commitLiveTrackParam = null;
    instKnob.trigger("change", { detail: { value: 3.2 } });
    assert.equal(commands.at(-1).cmd, "set_track");
    scdaw.commitLiveTrackParam = savedCommit;

    // Knob change: audio-fx (with id and without id) and midi-fx
    fxKnob.trigger("change", { detail: { value: 0.7 } });
    assert.equal(commands.at(-1).cmd, "manage_fx");
    assert.equal(commands.at(-1).args.fxId, "f1");

    fxNoIdKnob.trigger("change", { detail: { value: 0.5 } });
    assert.equal(commands.at(-1).args.fxId, undefined);

    midiKnob.trigger("change", { detail: { value: 5 } });
    assert.equal(commands.at(-1).cmd, "manage_fx");
    assert.equal(commands.at(-1).args.fxType, "pitch");

    // Knob reset
    instKnob.trigger("reset");
    assert.equal(commands.at(-1).cmd, "reset_param");

    // Knob contextmenu (MIDI learn)
    instKnob.min = 0.1;
    instKnob.max = 4.0;
    instKnob.scaling = "linear";
    instKnob.trigger("contextmenu");
    assert.equal(midiLearns.length, 1);

    // Knob events when param is missing or _selectedTrackId is null
    const savedParam = instKnob.dataset.param;
    delete instKnob.dataset.param;
    instKnob.trigger("input", { detail: { value: 1 } });
    instKnob.trigger("change", { detail: { value: 1 } });
    instKnob.trigger("contextmenu");
    instKnob.dataset.param = savedParam;

    devices._selectedTrackId = null;
    instKnob.trigger("input", { detail: { value: 1 } });
    instKnob.trigger("change", { detail: { value: 1 } });
    instKnob.trigger("reset");
    instKnob.trigger("contextmenu");

    // Remove buttons & reset-device-btn with _selectedTrackId null (no-op)
    const removeBtns = shadowRoot.querySelectorAll(
      ".scdaw-devices__remove-btn",
    );
    const beforeNullClicks = commands.length;
    removeBtns[0].click();
    shadowRoot.getElementById("reset-device-btn").click();
    assert.equal(commands.length, beforeNullClicks);

    // Remove buttons & reset-device-btn with _selectedTrackId set
    devices._selectedTrackId = "t1";
    // midi-fx remove
    removeBtns[0].click();
    assert.equal(commands.at(-1).cmd, "manage_fx");
    assert.equal(commands.at(-1).args.action, "remove");
    // instrument remove
    removeBtns[1].click();
    assert.equal(commands.at(-1).cmd, "set_instrument");
    assert.equal(commands.at(-1).args.instrument, "none");
    // audio-fx remove (with id and without id)
    removeBtns[2].click();
    assert.equal(commands.at(-1).args.fxId, "f1");
    removeBtns[3].click();
    assert.equal(commands.at(-1).args.fxId, undefined);

    // Reset device button
    shadowRoot.getElementById("reset-device-btn").click();
    assert.equal(commands.at(-1).cmd, "reset_track");

    // Switch to empty track (chain.length === 0)
    scdaw.selectedTrackId.set("t2");
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(shadowRoot.innerHTML.includes("No devices loaded"));

    // Empty tracks fallback
    scdaw.selectedTrackId.set(null);
    scdaw.project.set({ ...scdaw.project.get(), tracks: [] });
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(shadowRoot.innerHTML.includes("None"));

    devices.disconnectedCallback();
  });
});
