import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { getDeviceChainForTrack } from "./get-device-chain-for-track.js";
import { shouldPreserveDevicesDom } from "./should-preserve-devices-dom.js";
import { ShadowClawDawDevices } from "./shadow-claw-daw-devices.js";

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
