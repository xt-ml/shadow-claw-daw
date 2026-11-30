import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawDevices } from "../shadow-claw-daw-devices/shadow-claw-daw-devices.js";
import { formatPosition } from "./format-position.js";
import { calculateTransportWheelValue } from "./calculate-transport-wheel-value.js";
import { setupTransportWheelControls } from "./setup-transport-wheel-controls.js";
import { calculateBpmDragValue } from "./calculate-bpm-drag-value.js";
import { setupBpmDragControl } from "./setup-bpm-drag-control.js";
import { shouldPromptRecordOptions } from "./should-prompt-record-options.js";
import { ShadowClawDawSynth } from "../shadow-claw-daw-synth/shadow-claw-daw-synth.js";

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
    new URL("./shadow-claw-daw-transport.js", import.meta.url),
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

test("shadow-claw-daw-transport: calculateBarsAdjustment and parseSignatureString handle clamping, shift-step, and validation", async () => {
  const { calculateBarsAdjustment } =
    await import("./calculate-bars-adjustment.js");
  const { parseSignatureString } = await import("./parse-signature-string.js");
  const { ShadowClawDawTransport } =
    await import("./shadow-claw-daw-transport.js");
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");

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

test("MIDI Learn UI & Live Redraw (Gaps 1 & 4): transport MIDI dialog, mixer Learn toggle & contextmenu, synth/devices contextmenu, and immediate liveRevision redraw", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawTransport } =
    await import("./shadow-claw-daw-transport.js");
  const { ShadowClawDawMixer } =
    await import("../shadow-claw-daw-mixer/shadow-claw-daw-mixer.js");
  const { ShadowClawDawSynth } =
    await import("../shadow-claw-daw-synth/shadow-claw-daw-synth.js");
  const { ShadowClawDawDevices } =
    await import("../shadow-claw-daw-devices/shadow-claw-daw-devices.js");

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
      new URL("./shadow-claw-daw-transport.js", import.meta.url),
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
        "../shadow-claw-daw-synth/shadow-claw-daw-synth.js",
        import.meta.url,
      ),
      "utf8",
    );
    const devicesSrc = await fs.readFile(
      new URL(
        "../shadow-claw-daw-devices/shadow-claw-daw-devices.js",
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
        "../shadow-claw-daw-timeline/shadow-claw-daw-timeline.js",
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
