import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { encodeDx7SysexVoice } from "../../shadow-claw-daw-syx/encode-dx7-sysex-voice.js";
import { INSTRUMENT_SCHEMAS } from "../../shadow-claw-daw-schema/instrument-schemas.js";
import { shouldPreserveSynthDom } from "./should-preserve-synth-dom.js";
import { ShadowClawDawSynth } from "./shadow-claw-daw-synth.js";
import { withPatched } from "../../../../test/helpers/studio-helpers.mjs";
import { flushMicrotasks } from "../../../../test/helpers/studio-helpers.mjs";

test("ShadowClawDawSynth: lifecycle, MutationObserver, reactive effect, scope loop, and DOM sync", async () => {
  const origProject = scdaw.getProject();
  const origSelected = scdaw.selectedTrackId.get();
  const rafCallbacks = [];
  let cancelledRafId = null;
  let observerCallback = null;
  let observerDisconnected = false;

  class MockMutationObserver {
    constructor(cb) {
      observerCallback = cb;
    }
    observe() {}
    disconnect() {
      observerDisconnected = true;
    }
  }

  await withPatched(
    globalThis,
    {
      requestAnimationFrame: (cb) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      },
      cancelAnimationFrame: (id) => {
        cancelledRafId = id;
      },
      MutationObserver: MockMutationObserver,
    },
    async () => {
      const proj = {
        bpm: 120,
        lengthBars: 2,
        signature: [4, 4],
        tracks: [
          {
            id: "t-synth",
            name: "Lead",
            kind: "synth",
            instrument: "synth",
            params: {
              cutoff: 1200,
              waveform: "sawtooth",
              monophonic: false,
              attack: 0.02,
              decay: 0.2,
              sustain: 0.6,
              release: 0.3,
              patchName: "Init Lead",
            },
            notes: [
              {
                position: 0,
                pitch: 60,
                duration: 240,
                velocity: 0.8,
                locks: { cutoff: 900 },
              },
              {
                position: 240,
                pitch: 64,
                duration: 240,
                velocity: 0.8,
                locks: {},
              },
              { position: 480, pitch: 67, duration: 240, velocity: 0.8 },
            ],
          },
          {
            id: "t-audio",
            name: "Vocals",
            kind: "audio",
            audioClips: [],
          },
        ],
      };

      const synth = new ShadowClawDawSynth();
      mountMockComponent(synth);
      // Also verify attachShadow branch in constructor by constructing with prototype attachShadow
      const origAttach = ShadowClawDawSynth.prototype.attachShadow;
      ShadowClawDawSynth.prototype.attachShadow = function () {
        this._attachedShadow = true;
      };
      try {
        const s2 = new ShadowClawDawSynth();
        assert.equal(s2._attachedShadow, true);
      } finally {
        if (origAttach) ShadowClawDawSynth.prototype.attachShadow = origAttach;
        else delete ShadowClawDawSynth.prototype.attachShadow;
      }

      // Test helper methods directly
      assert.equal(synth._computeLockSig(null), "");
      assert.equal(synth._computeLockSig({ notes: null }), "");
      assert.match(
        synth._computeLockSig(proj.tracks[0]),
        /^0:\{"cutoff":900\}$/,
      );

      // _isContainerHidden branches
      assert.equal(synth._isContainerHidden(), false);
      synth.hidden = true;
      assert.equal(synth._isContainerHidden(), true);
      synth.hidden = false;
      synth.classList = { contains: (c) => c === "hidden" };
      assert.equal(synth._isContainerHidden(), true);
      synth.classList = { contains: () => false };
      synth.parentElement = { hidden: true };
      assert.equal(synth._isContainerHidden(), true);
      synth.parentElement = { classList: { contains: (c) => c === "hidden" } };
      assert.equal(synth._isContainerHidden(), true);
      synth.parentElement = null;
      assert.equal(synth._isContainerHidden(), false);

      // _resolveInstrument & _getSchemaForInstrument branches
      assert.equal(synth._resolveInstrument(null), "synth");
      assert.equal(synth._resolveInstrument({ kind: "drums" }), "drums");
      assert.equal(synth._resolveInstrument({ kind: "midi" }), "synth");
      assert.equal(synth._resolveInstrument({ instrument: "" }), "synth");
      assert.equal(
        synth._resolveInstrument({ instrument: "TUBULAR" }),
        "tubular",
      );
      assert.equal(
        synth._getSchemaForInstrument("nonexistent-engine"),
        INSTRUMENT_SCHEMAS.synth,
      );

      // _resolveActiveTrack edge cases
      await withPatched(
        scdaw,
        {
          selectedTrackId: { get: () => null },
        },
        async () => {
          assert.equal(synth._resolveActiveTrack(null), null);
          assert.equal(synth._resolveActiveTrack({ tracks: [] }), null);
          const audioOnly = { tracks: [{ id: "a1", kind: "audio" }] };
          synth._selectedTrackId = null;
          assert.equal(synth._resolveActiveTrack(audioOnly)?.id, "a1");
          // Existing _selectedTrackId retained if still present
          assert.equal(synth._resolveActiveTrack(audioOnly)?.id, "a1");
          // Falls back to non-audio track when _selectedTrackId not in tracks
          synth._selectedTrackId = "missing";
          assert.equal(synth._resolveActiveTrack(proj)?.id, "t-synth");
        },
      );

      // Mount with live signals
      scdaw.project.set(proj);
      scdaw.selectedTrackId.set("t-synth");

      synth.connectedCallback();
      assert.ok(synth.shadowRoot.innerHTML.includes("Synthesizer Workbench"));
      assert.ok(rafCallbacks.length >= 1);

      // MutationObserver callback when hidden vs visible
      synth.hidden = true;
      observerCallback();
      synth.hidden = false;
      observerCallback();

      // Trigger reactive effect -> shouldPreserveSynthDom = true -> calls _syncDom
      const knob = synth.shadowRoot.querySelector("shadow-claw-daw-knob");
      if (knob) {
        knob._isDragging = true;
      }
      proj.tracks[0].params.cutoff = 2400;
      proj.tracks[0].params.waveform = "square";
      proj.tracks[0].params.patchName = "";
      scdaw.liveRevision.set((scdaw.liveRevision.get() || 0) + 1);
      if (knob) {
        knob._isDragging = false;
      }

      // Trigger reactive effect -> shouldPreserveSynthDom = false -> calls this.render() (lines 295-296)
      synth._renderedTrackId = null;
      scdaw.project.set({ ...proj, bpm: 121 });
      scdaw.project.set(proj);

      // Also test _syncDom directly with toggles, selects, knobs (missing param, unchanged value), tubular (no adsr/badge), no-track, no-shadowRoot
      synth._activeSection = "mod";
      synth.render();
      const extraKnob = createMockElement("shadow-claw-daw-knob", {}); // no data-param
      const extraSel = createMockElement("select", { "data-param-select": "" }); // empty param
      const extraTog = createMockElement("button", { "data-param-toggle": "" }); // empty param
      synth.shadowRoot.children.push(extraKnob, extraSel, extraTog);
      proj.tracks[0].params.monophonic = true;
      proj.tracks[0].params.lfoWaveform = "triangle";
      proj.tracks[0].params.lfoRate = 4.5;
      synth._syncDom(proj, proj.tracks[0], "synth");
      // Second call with unchanged values covers the false branches of value !== nextVal
      synth._syncDom(proj, proj.tracks[0], "synth");
      // Tubular _syncDom has no #synth-adsr-path or #synth-patch-badge
      proj.tracks[0].instrument = "tubular";
      synth.render();
      synth._syncDom(proj, proj.tracks[0], "tubular");
      proj.tracks[0].instrument = "synth";
      synth._activeSection = "mod";
      synth.render();
      synth._syncDom(proj, null, "synth");
      const savedSR = synth.shadowRoot;
      synth.shadowRoot = null;
      synth._syncDom(proj, proj.tracks[0], "synth");
      synth._drawOscilloscope();
      synth.render();
      synth._attachListeners(null, "synth");
      synth.shadowRoot = savedSR;

      // Test _drawOscilloscope with track analyser, masterAnalyser, and no analyser
      const trackAnalyser = {
        fftSize: 128,
        getFloatTimeDomainData(buf) {
          for (let i = 0; i < buf.length; i++) buf[i] = Math.sin(i * 0.2);
        },
      };
      const masterAnalyser = {
        fftSize: 128,
        getFloatTimeDomainData(buf) {
          buf.fill(0.25);
        },
      };
      await withPatched(
        scdaw,
        {
          graph: {
            tracks: new Map([["t-synth", { analyser: trackAnalyser }]]),
            masterAnalyser,
          },
        },
        async () => {
          // Run rAF tick (resizes _scopeBuf to 128)
          rafCallbacks[0]();
          assert.equal(synth._scopeBuf.length, 128);
          // Run again with matching length
          synth._drawOscilloscope();
        },
      );

      // Master analyser fallback
      await withPatched(
        scdaw,
        {
          graph: {
            tracks: new Map(),
            masterAnalyser,
          },
        },
        async () => {
          synth._drawOscilloscope();
        },
      );

      // No analyser fallback
      await withPatched(scdaw, { graph: null }, async () => {
        synth._drawOscilloscope();
      });

      // Canvas edge cases: getContext returns null / no canvas
      const canvas = synth.shadowRoot.getElementById("synth-scope-canvas");
      const origGetCtx = canvas.getContext;
      canvas.width = 0;
      canvas.height = 0;
      synth._drawOscilloscope();
      canvas.getContext = () => null;
      synth._drawOscilloscope();
      canvas.getContext = origGetCtx;

      // Disconnect cleans up rAF, effect, observer
      synth.disconnectedCallback();
      assert.ok(cancelledRafId !== null);
      assert.equal(observerDisconnected, true);
      // Calling again is safe
      synth.disconnectedCallback();

      // MutationObserver throwing error is swallowed gracefully
      await withPatched(
        globalThis,
        {
          MutationObserver: class {
            constructor() {
              throw new Error("no MO");
            }
          },
          requestAnimationFrame: undefined,
        },
        async () => {
          const s3 = new ShadowClawDawSynth();
          mountMockComponent(s3);
          s3.connectedCallback();
          s3.disconnectedCallback();
        },
      );

      // Restore engine state
      scdaw.project.set(origProject);
      scdaw.selectedTrackId.set(origSelected);
    },
  );
});

test("ShadowClawDawSynth: renders all engines, sections, controls, and handles all UI events & SysEx", async () => {
  const origProject = scdaw.getProject();
  const origSelected = scdaw.selectedTrackId.get();
  const commands = [];
  const liveUpdates = [];
  const committed = [];
  const previewed = [];
  const midiLearns = [];
  let selectedTracks = [];

  const tracks = [
    {
      id: "t-main",
      name: "Main Synth",
      kind: "synth",
      instrument: "synth",
      defaultPitch: 62,
      params: {
        waveform: "sawtooth",
        cutoff: 1500,
        monophonic: false,
        patchName: "Warm Pad",
      },
      notes: [
        {
          position: 0,
          pitch: 60,
          duration: 240,
          velocity: 0.9,
          locks: { cutoff: 700 },
        },
      ],
    },
    {
      id: "t-drums",
      name: "Drums",
      kind: "drums",
      params: {},
      notes: [],
    },
  ];
  const project = { bpm: 128, lengthBars: 2, signature: [4, 4], tracks };

  await withPatched(
    scdaw,
    {
      getProject: () => project,
      selectTrack: (id) => selectedTracks.push(id),
      sendCommand: async (cmd, args) => {
        commands.push({ cmd, args });
        return { ok: true };
      },
      ensureContext: async () => {},
      previewNote: (tid, pitch, vel, dur) =>
        previewed.push({ tid, pitch, vel, dur }),
      setLiveTrackParam: (tid, patch) => liveUpdates.push({ tid, patch }),
      commitLiveTrackParam: (tid) => committed.push(tid),
      midi: {
        startMidiLearn: (opts) => midiLearns.push(opts),
      },
    },
    async () => {
      scdaw.project.set(project);
      scdaw.selectedTrackId.set("t-main");

      const synth = new ShadowClawDawSynth();
      mountMockComponent(synth);

      // 1. Render every engine across osc and filter sections
      const allEngines = [
        "synth",
        "vaporisateur",
        "tubular",
        "psg",
        "cubed",
        "808",
        "pluck",
        "neon",
        "korpus",
        "noise-pad",
        "nano",
        "soundfont",
      ];
      for (const eng of allEngines) {
        tracks[0].instrument = eng;
        synth._activeSection = "osc";
        synth.render();
        assert.ok(synth.shadowRoot.innerHTML.includes("scdaw-synth"));
        synth._activeSection = "filter";
        synth.render();
      }

      // Procedural synthesis empty-keys callout (custom instrument with empty schema)
      tracks[0].instrument = "custom-empty";
      const origGetSchema = synth._getSchemaForInstrument.bind(synth);
      synth._getSchemaForInstrument = () => ({});
      synth._activeSection = "osc";
      synth.render();
      assert.match(synth.shadowRoot.innerHTML, /procedural synthesis/i);
      synth._getSchemaForInstrument = origGetSchema;

      // Invalid section resets to first section
      tracks[0].instrument = "synth";
      synth._activeSection = "nonexistent-tab";
      synth.render();
      assert.equal(synth._activeSection, "osc");

      // _renderControlHtml edge cases (missing spec, string type, numeric knob with all defaults omitted)
      assert.equal(synth._renderControlHtml("x", undefined, 1), "");
      const strHtml = synth._renderControlHtml(
        "patchName",
        { type: "string", default: "Init" },
        undefined,
      );
      assert.match(strHtml, /data-param-text="patchName"/);
      const minimalKnobHtml = synth._renderControlHtml(
        "customKnob",
        { type: "number" },
        undefined,
      );
      assert.match(minimalKnobHtml, /shadow-claw-daw-knob/);

      // _renderActiveSectionHtml with unknown section falls back to SECTION_PARAM_KEYS.osc
      synth._activeSection = "unknown";
      assert.match(
        synth._renderActiveSectionHtml(
          project,
          tracks[0],
          "synth",
          tracks[0].params,
          INSTRUMENT_SCHEMAS.synth,
        ),
        /scdaw-synth__controls-grid/,
      );
      // Mod section with missing lengthBars/signature/notes and fallback lock value 800
      synth._activeSection = "mod";
      synth._lockParam = "nonexistentLockParam";
      const modFallbackHtml = synth._renderActiveSectionHtml(
        { bpm: 120, tracks: [] },
        { id: "t-x", params: {} },
        "tubular",
        {},
        INSTRUMENT_SCHEMAS.tubular,
      );
      assert.match(modFallbackHtml, /value="800"/);
      synth._lockParam = "cutoff";
      synth._activeSection = "osc";

      // Tubular render with undefined algorithm & feedback
      tracks[0].instrument = "tubular";
      tracks[0].params = {};
      synth._activeSection = "ops";
      synth.render();
      tracks[0].instrument = "synth";
      tracks[0].params = {
        waveform: "sawtooth",
        cutoff: 1500,
        monophonic: false,
        patchName: "Warm Pad",
      };
      synth._activeSection = "osc";

      // 2. Header controls: track select, engine select, preset select, audition, reset
      synth.render();
      const trackSel = synth.shadowRoot.getElementById("synth-track-select");
      trackSel.value = "t-drums";
      trackSel.trigger("change");
      assert.deepEqual(selectedTracks, ["t-drums"]);

      const engineSel = synth.shadowRoot.getElementById("synth-engine-select");
      engineSel.value = "psg";
      engineSel.trigger("change");
      assert.equal(commands.at(-1).cmd, "set_instrument");
      assert.equal(commands.at(-1).args.instrument, "psg");

      const presetSel = synth.shadowRoot.getElementById("synth-preset-select");
      presetSel.value = "";
      presetSel.trigger("change"); // empty value -> no command
      const countBefore = commands.length;
      presetSel.value = "acid-bass";
      presetSel.trigger("change");
      assert.equal(commands.length, countBefore + 1);
      assert.equal(commands.at(-1).cmd, "apply_preset");

      const auditionBtn = synth.shadowRoot.getElementById("synth-audition-btn");
      auditionBtn.click();
      await flushMicrotasks();
      assert.equal(previewed.at(-1).pitch, 62);

      // Audition on drum track (defaultPitch unset -> 36)
      scdaw.selectedTrackId.set("t-drums");
      synth.render();
      synth.shadowRoot.getElementById("synth-audition-btn").click();
      await flushMicrotasks();
      assert.equal(previewed.at(-1).pitch, 36);

      // Audition on synth track without defaultPitch -> 60
      scdaw.selectedTrackId.set("t-main");
      tracks[0].defaultPitch = undefined;
      synth.render();
      synth.shadowRoot.getElementById("synth-audition-btn").click();
      await flushMicrotasks();
      assert.equal(previewed.at(-1).pitch, 60);

      // Reset button
      synth.shadowRoot.getElementById("synth-reset-btn").click();
      assert.equal(commands.at(-1).cmd, "reset_track");

      // 3. Knob interactions: input, change (with commitLiveTrackParam & without), reset, contextmenu
      const knob = synth.shadowRoot.querySelector("shadow-claw-daw-knob");
      assert.ok(knob);
      knob.trigger("input", { detail: { value: 0.75 } });
      assert.equal(liveUpdates.length, 1);

      knob.trigger("change", { detail: { value: 0.8 } });
      assert.equal(committed.length, 1);

      // Fallback when commitLiveTrackParam is not a function
      await withPatched(
        scdaw,
        { commitLiveTrackParam: undefined },
        async () => {
          knob.trigger("change", { detail: { value: 0.85 } });
          assert.equal(commands.at(-1).cmd, "set_track");
        },
      );

      knob.trigger("reset");
      assert.equal(commands.at(-1).cmd, "reset_param");

      knob.trigger("contextmenu");
      assert.equal(midiLearns.length, 1);

      // Param select binding
      const paramSel = synth.shadowRoot.querySelector("[data-param-select]");
      assert.ok(paramSel);
      paramSel.value = "square";
      paramSel.trigger("change");
      assert.equal(commands.at(-1).cmd, "set_track");

      // 4. Ops tab: non-tubular callout -> switch to tubular -> operator cards & algorithm select
      const opsTab = synth.shadowRoot.getElementById("synth-tab-ops");
      opsTab.click();
      assert.equal(synth._activeSection, "ops");
      const switchTubBtn = synth.shadowRoot.getElementById(
        "synth-switch-tubular-btn",
      );
      assert.ok(switchTubBtn);
      switchTubBtn.click();
      assert.equal(commands.at(-1).args.instrument, "tubular");

      // Render tubular in ops section
      tracks[0].instrument = "tubular";
      tracks[0].params = { algorithm: 5, feedback: 6, patchName: "E.PIANO 1" };
      synth.render();
      const algoSel = synth.shadowRoot.getElementById("synth-algo-select");
      assert.ok(algoSel);
      algoSel.value = "11";
      algoSel.trigger("change");
      assert.equal(commands.at(-1).args.params.algorithm, 11);

      // Click operator card 2 (changes _activeOp), then click op 2 again (no-op)
      const opCards = synth.shadowRoot.querySelectorAll(
        ".scdaw-synth__op-card",
      );
      assert.equal(opCards.length, 6);
      opCards[1].click();
      assert.equal(synth._activeOp, 2);
      synth.shadowRoot.querySelectorAll(".scdaw-synth__op-card")[1].click();
      assert.equal(synth._activeOp, 2);

      // Also test data-param-text listener by rendering a text param input
      tracks[0].instrument = "tubular";
      synth._activeSection = "osc";
      // Inject a text param temporarily into tubular schema? No - do not mutate production schema.
      // Instead render directly with a mock element or test on nano/synth toggle + text via _attachListeners
      // Test toggle on synth mod tab (monophonic is boolean!)
      tracks[0].instrument = "synth";
      synth._activeSection = "mod";
      synth.render();
      const toggleBtn = synth.shadowRoot.querySelector("[data-param-toggle]");
      assert.ok(toggleBtn);
      toggleBtn.click();
      assert.equal(commands.at(-1).cmd, "set_track");
      assert.equal(commands.at(-1).args.params.monophonic, true);

      // Test data-param-text listener via tubular patchName or synthetic text input
      // Check if any engine has a string param in osc/filter; if not, test _attachListeners on a shadowRoot containing [data-param-text]
      const textInp = createMockElement("input", {
        "data-param-text": "patchName",
        value: "Brass",
      });
      synth.shadowRoot.children.push(textInp);
      synth._attachListeners(tracks[0], "synth");
      textInp.value = "Poly Brass";
      textInp.trigger("change");
      assert.equal(commands.at(-1).args.params.patchName, "Poly Brass");

      // 5. Mod tab: Step parameter locks
      synth._activeSection = "mod";
      synth.render();
      const lockStepSel = synth.shadowRoot.getElementById("synth-lock-step");
      lockStepSel.value = "2";
      lockStepSel.trigger("change");
      assert.equal(synth._lockStep, 2);

      const lockParamSel = synth.shadowRoot.getElementById("synth-lock-param");
      lockParamSel.value = "resonance";
      lockParamSel.trigger("change");
      assert.equal(synth._lockParam, "resonance");

      const lockValInp = synth.shadowRoot.getElementById("synth-lock-value");
      lockValInp.value = "8.5";
      synth.shadowRoot.getElementById("synth-lock-apply-btn").click();
      assert.equal(commands.at(-1).cmd, "set_step_lock");
      assert.equal(commands.at(-1).args.value, 8.5);

      synth.shadowRoot.getElementById("synth-lock-clear-btn").click();
      assert.equal(commands.at(-1).cmd, "set_step_lock");
      assert.equal(commands.at(-1).args.clear, true);

      // 6. Mod tab: DX7 .syx librarian import, voice select, error handling, export
      const syxImportBtn = synth.shadowRoot.getElementById(
        "synth-syx-import-btn",
      );
      const syxInput = synth.shadowRoot.getElementById("synth-syx-input");
      let fileClickCount = 0;
      syxInput.click = () => {
        fileClickCount++;
      };
      syxImportBtn.click();
      assert.equal(fileClickCount, 1);

      // Empty files -> no-op
      syxInput.files = [];
      syxInput.trigger("change");
      await flushMicrotasks();

      // Valid .syx file
      const validSyx = encodeDx7SysexVoice(
        { algorithm: 5, feedback: 4 },
        "TEST FM",
      );
      syxInput.files = [
        {
          name: "cartridge.syx",
          arrayBuffer: async () =>
            validSyx.buffer.slice(
              validSyx.byteOffset,
              validSyx.byteOffset + validSyx.byteLength,
            ),
        },
      ];
      syxInput.trigger("change");
      await flushMicrotasks();
      assert.equal(synth._syxVoices.length, 1);
      assert.match(synth._syxStatus, /Loaded 1 DX7 voice/);
      assert.equal(commands.at(-1).args.instrument, "tubular");

      // Select voice from loaded cartridge
      const voiceSel = synth.shadowRoot.getElementById(
        "synth-syx-voice-select",
      );
      voiceSel.value = "0";
      voiceSel.trigger("change");
      await flushMicrotasks();
      assert.match(synth._syxStatus, /Active cartridge voice/);

      // Invalid voice index -> no-op
      voiceSel.value = "99";
      voiceSel.trigger("change");
      await flushMicrotasks();

      // Invalid .syx file -> Error branch
      const syxInput2 = synth.shadowRoot.getElementById("synth-syx-input");
      syxInput2.files = [
        {
          name: "bad.syx",
          arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
        },
      ];
      syxInput2.trigger("change");
      await flushMicrotasks();
      assert.match(synth._syxStatus, /SysEx import failed/);

      // Non-Error rejection in .syx import
      const syxInput3 = synth.shadowRoot.getElementById("synth-syx-input");
      syxInput3.files = [
        {
          name: "bad2.syx",
          arrayBuffer: async () => {
            throw "raw failure";
          },
        },
      ];
      syxInput3.trigger("change");
      await flushMicrotasks();
      assert.match(synth._syxStatus, /raw failure/);

      // Export .syx with mocked document & URL.createObjectURL
      let createdAnchor = null;
      let revokedUrl = null;
      const origCreateObjUrl = URL.createObjectURL;
      const origRevokeObjUrl = URL.revokeObjectURL;
      await withPatched(
        globalThis,
        {
          document: {
            createElement: (tag) => {
              createdAnchor = createMockElement(tag);
              return createdAnchor;
            },
            body: createMockElement("body"),
          },
          setTimeout: (fn) => {
            fn();
            return 1;
          },
        },
        async () => {
          URL.createObjectURL = () => "blob:mock-syx";
          URL.revokeObjectURL = (u) => {
            revokedUrl = u;
          };
          try {
            synth.shadowRoot.getElementById("synth-syx-export-btn").click();
            assert.ok(createdAnchor);
            assert.match(createdAnchor.download, /\.syx$/);
            assert.equal(revokedUrl, "blob:mock-syx");
            assert.match(synth._syxStatus, /Exported \d+-byte DX7 \.syx voice/);
          } finally {
            URL.createObjectURL = origCreateObjUrl;
            URL.revokeObjectURL = origRevokeObjUrl;
          }
        },
      );

      // Export .syx without document (fallback path)
      synth.shadowRoot.getElementById("synth-syx-export-btn").click();
      assert.match(synth._syxStatus, /Exported \d+-byte DX7 \.syx voice/);

      // Render with no tracks at all (trackId = null) -> guards on listeners
      project.tracks = [];
      scdaw.selectedTrackId.set(null);
      synth._selectedTrackId = null;
      synth._activeSection = "osc";
      synth.render();
      synth.shadowRoot.getElementById("synth-audition-btn").click();
      synth.shadowRoot.getElementById("synth-reset-btn").click();
      synth.shadowRoot
        .getElementById("synth-track-select")
        .trigger("change", { target: null });
      synth.shadowRoot.getElementById("synth-engine-select").trigger("change");
      synth.shadowRoot.getElementById("synth-preset-select").trigger("change");
      synth.shadowRoot
        .querySelector("shadow-claw-daw-knob")
        ?.trigger("input", { detail: { value: 1 } });
      synth.shadowRoot
        .querySelector("shadow-claw-daw-knob")
        ?.trigger("change", { detail: { value: 1 } });
      synth.shadowRoot.querySelector("shadow-claw-daw-knob")?.trigger("reset");
      synth.shadowRoot
        .querySelector("shadow-claw-daw-knob")
        ?.trigger("contextmenu");
      synth.shadowRoot.querySelector("[data-param-select]")?.trigger("change");

      // Ops & mod guards when trackId is null
      synth._activeSection = "ops";
      synth.render();
      synth.shadowRoot.getElementById("synth-switch-tubular-btn")?.click();
      synth._activeSection = "mod";
      synth.render();
      synth.shadowRoot
        .getElementById("synth-lock-step")
        .trigger("change", { target: null });
      synth.shadowRoot.getElementById("synth-lock-step").value = "";
      synth.shadowRoot.getElementById("synth-lock-step").trigger("change");
      synth.shadowRoot
        .getElementById("synth-lock-param")
        .trigger("change", { target: null });
      synth.shadowRoot.getElementById("synth-lock-param").value = "";
      synth.shadowRoot.getElementById("synth-lock-param").trigger("change");
      synth.shadowRoot.getElementById("synth-lock-apply-btn").click();
      synth.shadowRoot.getElementById("synth-lock-clear-btn").click();
      synth.shadowRoot
        .getElementById("synth-syx-voice-select")
        .trigger("change", { target: null });
      synth.shadowRoot.getElementById("synth-syx-export-btn").click();
      synth.shadowRoot.querySelector("[data-param-toggle]")?.click();

      // Missing dataset.param / dataset.section guards with valid track
      const mockTrack = {
        id: "t-guard",
        name: "Guard",
        kind: "synth",
        instrument: "tubular",
        params: {},
      };
      project.tracks = [mockTrack];
      scdaw.selectedTrackId.set("t-guard");
      synth._activeSection = "osc";
      synth.render();
      const bareKnob = createMockElement("shadow-claw-daw-knob", {});
      const bareTab = createMockElement("button", {
        class: "scdaw-synth__tab",
      });
      const bareText = createMockElement("input", { "data-param-text": "" });
      const algoSelGuard = synth.shadowRoot.getElementById("synth-algo-select");
      synth.shadowRoot.children.push(bareKnob, bareTab, bareText);
      synth._attachListeners(mockTrack, "tubular");
      bareKnob.trigger("input", { detail: { value: 1 } });
      bareKnob.trigger("change", { detail: { value: 1 } });
      bareKnob.trigger("reset");
      bareKnob.trigger("contextmenu");
      bareText.trigger("change");
      algoSelGuard?.trigger("change", { target: null });
      bareTab.click();

      scdaw.project.set(origProject);
      scdaw.selectedTrackId.set(origSelected);
    },
  );
});
