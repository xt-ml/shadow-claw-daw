import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawTransport } from "./shadow-claw-daw-transport.js";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawTransport: lifecycle, sync, playback, recording dialogs, MIDI modal, capture, and controls", async () => {
  await withBrowserGlobals(
    {
      HTMLDialogElement: class HTMLDialogElement {},
      Blob:
        globalThis.Blob ||
        class Blob {
          constructor(parts, opts) {
            this.parts = parts;
            this.type = opts?.type;
          }
        },
      URL: {
        createObjectURL: () => "blob:mock-url",
        revokeObjectURL: () => {},
      },
    },
    async ({ flushRaf }) => {
      const commands = [];
      let stateObj = {
        playing: false,
        recording: false,
        bar: 2,
        beat: 3,
        step: 4,
        audio: "suspended",
        positionPpqn: 0,
      };
      let projectObj = {
        bpm: 120,
        swing: 0.1,
        lengthBars: 4,
        signature: [7, 8], // non-preset to test custom option append
        metronome: { enabled: false },
        tracks: [
          {
            id: "trk-synth",
            name: "Lead Synth",
            kind: "synth",
            midiInput: { deviceId: "dev-1", channel: 0 },
          },
          {
            id: "trk-audio",
            name: "Vocals (Take 1)",
            kind: "audio",
            recordArm: true,
            audioClips: [{ id: "ac1", time: 0, duration: 4 }],
          },
        ],
        midiMappings: [
          {
            id: "m1",
            cc: 7,
            channel: 0,
            trackId: "trk-synth",
            param: "volume",
            mode: "continuous",
            min: 0,
            max: 1.5,
          },
          {
            id: "m2",
            cc: 7,
            channel: "omni",
            trackId: "master",
            param: "volume",
          }, // conflict + reserved
          {
            id: "m3",
            cc: 20,
            channel: "",
            trackId: "transport",
            param: "play",
            mode: "trigger",
          },
          {
            id: "m4",
            cc: 21,
            channel: 1,
            trackId: "missing-track",
            param: "mute",
            mode: "toggle",
          },
        ],
      };

      let midiStateVal = {
        status: "idle",
        inputs: [
          {
            id: "in1",
            name: "Keystation",
            manufacturer: "M-Audio",
            enabled: true,
          },
          { id: "in2", name: "Pad", enabled: false },
        ],
        outputs: [{ id: "out1", name: "SynthOut", manufacturer: "Roland" }],
        lastMessage: {
          portName: "Keystation",
          channel: 0,
          type: "cc",
          controller: 74,
          value: 100,
        },
        learning: { active: false, target: null },
        softTakeover: true,
      };

      const midiCalls = [];
      const mockMidi = {
        state: { get: () => midiStateVal },
        init: async () => {
          midiCalls.push("init");
          midiStateVal = { ...midiStateVal, status: "ready" };
        },
        setSoftTakeover: (v) => midiCalls.push(["softTakeover", v]),
        setInputPortEnabled: (id, v) => midiCalls.push(["portEnabled", id, v]),
        startMidiLearn: (t) => {
          midiCalls.push(["startLearn", t]);
          midiStateVal = {
            ...midiStateVal,
            learning: { active: true, target: t },
          };
        },
        cancelMidiLearn: () => {
          midiCalls.push("cancelLearn");
          midiStateVal = {
            ...midiStateVal,
            learning: { active: false, target: null },
          };
        },
      };

      let captureCountVal = 2;
      let commitCaptureResult = { addedCount: 2 };
      let startRecError = null;
      let stopRecResult = { ok: false, message: "nothing recorded" };
      let selectedTrackVal = "trk-synth";
      const engineCalls = [];

      await withPatched(
        scdaw,
        {
          getState: () => stateObj,
          getProject: () => projectObj,
          project: { get: () => projectObj },
          state: { get: () => stateObj },
          liveRevision: { get: () => 1 },
          selectedTrackId: { get: () => selectedTrackVal },
          midi: mockMidi,
          midiCaptureCount: { get: () => captureCountVal },
          sendCommand: async (cmd, args) => {
            commands.push([cmd, args]);
            return { ok: true };
          },
          play: () => engineCalls.push("play"),
          pause: () => engineCalls.push("pause"),
          stop: () => engineCalls.push("stop"),
          unlockAudio: async () => engineCalls.push("unlockAudio"),
          previewMetronomeClick: (v) => engineCalls.push(["previewMetro", v]),
          reportError: (e, o) => engineCalls.push(["reportError", o?.title]),
          startRecording: async (id, opts) => {
            engineCalls.push(["startRec", id, opts]);
            if (startRecError) throw startRecError;
          },
          stopRecording: async () => {
            engineCalls.push("stopRec");
            return stopRecResult;
          },
          commitCapturedMidi: async () => commitCaptureResult,
          setLiveTransportParam: (p) => engineCalls.push(["liveTransport", p]),
          commitLiveTransportParam: () =>
            engineCalls.push("commitLiveTransport"),
        },
        async () => {
          const el = new ShadowClawDawTransport();
          // Guard when shadowRoot is null
          el.shadowRoot = null;
          el._sync();
          el._syncProject(projectObj);
          el.render();

          const { shadowRoot } = mountMockComponent(el);
          // connectedCallback renders, starts RAF loop, runs effect
          el.connectedCallback();
          flushRaf();

          // Verify _sync with playing=true, recording=true, audio="running"
          stateObj = {
            ...stateObj,
            playing: true,
            recording: true,
            audio: "running",
          };
          el._sync();
          assert.equal(
            shadowRoot.getElementById("play-btn").textContent,
            "⏸ Pause",
          );
          assert.equal(
            shadowRoot.getElementById("rec-btn").textContent,
            "⏹ Stop REC",
          );
          assert.equal(
            shadowRoot.getElementById("audio-btn").style.display,
            "none",
          );

          // Verify _syncProject with custom signature (not in options)
          const sigSelect = shadowRoot.getElementById("signature-select");
          sigSelect.options = [{ value: "4/4" }];
          el._syncProject({
            ...projectObj,
            signature: [9, 8],
            lengthBars: 1,
            metronome: { enabled: true },
          });
          assert.equal(
            shadowRoot.getElementById("bars-dec-btn").disabled,
            true,
          );
          assert.equal(
            shadowRoot.getElementById("bars-inc-btn").disabled,
            false,
          );

          // Play / Pause / Stop / Audio / Panic / Metro buttons
          shadowRoot.getElementById("play-btn").click();
          assert.ok(engineCalls.includes("pause"));
          stateObj.playing = false;
          shadowRoot.getElementById("play-btn").click();
          assert.ok(engineCalls.includes("play"));
          shadowRoot.getElementById("play-btn").trigger("contextmenu");

          shadowRoot.getElementById("stop-btn").click();
          assert.ok(engineCalls.includes("stop"));
          shadowRoot.getElementById("audio-btn").click();
          assert.ok(engineCalls.includes("unlockAudio"));
          shadowRoot.getElementById("panic-btn").click();
          assert.ok(commands.some(([c]) => c === "panic"));

          // Metronome toggle on & off
          await shadowRoot.getElementById("metro-btn").click();
          assert.ok(
            commands.some(
              ([c, a]) => c === "set_metronome" && a.enabled === true,
            ),
          );
          projectObj.metronome.enabled = true;
          await shadowRoot.getElementById("metro-btn").click();
          assert.ok(
            commands.some(
              ([c, a]) => c === "set_metronome" && a.enabled === false,
            ),
          );

          // Recording: stopRecording when recording=true
          stateObj.recording = true;
          await shadowRoot.getElementById("rec-btn").click();
          assert.ok(engineCalls.includes("stopRec"));

          // Recording: collision dialog opens when audio track has overlapping clip at beat 0
          stateObj.recording = false;
          selectedTrackVal = "trk-audio";
          await shadowRoot.getElementById("rec-btn").click();
          const recDialog = shadowRoot.getElementById("scdaw-rec-dialog");
          assert.equal(recDialog.open, true);

          // Test rec-opt-new, rec-opt-append, rec-opt-overdub success & error
          await shadowRoot.getElementById("rec-opt-new").click();
          await shadowRoot.getElementById("rec-opt-append").click();
          await shadowRoot.getElementById("rec-opt-overdub").click();

          startRecError = { name: "NotAllowedError", message: "Denied" };
          await shadowRoot.getElementById("rec-opt-new").click();
          await shadowRoot.getElementById("rec-opt-append").click();
          await shadowRoot.getElementById("rec-opt-overdub").click();
          assert.equal(
            shadowRoot.getElementById("scdaw-error-dialog").open,
            true,
          );

          // Error dialog backdrop pointerdown/pointerup outside & close button
          const errDialog = shadowRoot.getElementById("scdaw-error-dialog");
          errDialog.trigger("pointerdown", { clientX: -10, clientY: -10 });
          errDialog.trigger("pointerup", { clientX: -10, clientY: -10 });
          assert.equal(errDialog.open, false);
          errDialog.showModal();
          shadowRoot.getElementById("error-dialog-close").click();
          assert.equal(errDialog.open, false);

          // Recording without collision (no audio track selected, falls back to recordArm, beat 20)
          stateObj.positionPpqn = 20 * 480;
          selectedTrackVal = null;
          startRecError = new Error("mic fail");
          await shadowRoot.getElementById("rec-btn").click();
          startRecError = null;
          // No recordArm -> falls back to first audio track
          projectObj.tracks[1].recordArm = false;
          await shadowRoot.getElementById("rec-btn").click();

          // Close/Cancel on rec dialog
          shadowRoot.getElementById("rec-dialog-close").click();
          shadowRoot.getElementById("rec-dialog-cancel").click();

          // BPM input change, dblclick, wheel, and drag
          const bpmInput = shadowRoot.getElementById("bpm-input");
          bpmInput.value = "135";
          bpmInput.trigger("change");
          bpmInput.trigger("dblclick");
          bpmInput.trigger("wheel", { deltaY: -10 });
          const bpmContainer = shadowRoot.querySelector(
            ".scdaw-transport__item--bpm",
          );
          bpmContainer.trigger("pointerdown", { clientY: 100, pointerId: 1 });
          bpmContainer.trigger("pointermove", { clientY: 80, pointerId: 1 });
          bpmContainer.trigger("pointerup", { pointerId: 1 });

          // Swing input: input, change, dblclick, wheel (with and without liveTransportParam)
          const swingInput = shadowRoot.getElementById("swing-input");
          swingInput.value = "25";
          swingInput.trigger("input");
          swingInput.trigger("change");
          swingInput.trigger("dblclick");
          swingInput.trigger("wheel", { deltaY: -10 });

          await withPatched(
            scdaw,
            {
              setLiveTransportParam: undefined,
              commitLiveTransportParam: undefined,
            },
            async () => {
              swingInput.value = "30";
              swingInput.trigger("input");
              swingInput.trigger("change");
            },
          );

          // Bars dec/inc/input/wheel & signature select
          shadowRoot.getElementById("bars-dec-btn").click();
          shadowRoot
            .getElementById("bars-inc-btn")
            .trigger("click", { shiftKey: true });
          const barsInput = shadowRoot.getElementById("bars-input");
          barsInput.value = "16";
          barsInput.trigger("change");
          barsInput.trigger("wheel", { deltaY: -10 });
          barsInput.trigger("wheel", { deltaY: 10, shiftKey: true });
          sigSelect.value = "3/4";
          sigSelect.trigger("change");

          // Keys toggle button
          const keysEvents = [];
          el.addEventListener("toggle-midi-keyboard", (e) =>
            keysEvents.push(e.detail),
          );
          shadowRoot.getElementById("keys-btn").click();
          shadowRoot.getElementById("keys-btn").click();
          assert.deepEqual(keysEvents, [{ visible: true }, { visible: false }]);

          // Capture MIDI button: with notes (addedCount > 0) and without notes (opens dialog)
          await shadowRoot.getElementById("capture-midi-btn").click();
          assert.equal(el._captureFeedbackCount, 2);
          commitCaptureResult = { addedCount: 0 };
          selectedTrackVal = "trk-synth";
          await shadowRoot.getElementById("capture-midi-btn").click();
          assert.equal(
            shadowRoot.getElementById("scdaw-capture-dialog").open,
            true,
          );
          shadowRoot.getElementById("capture-open-keys").click();
          assert.equal(
            shadowRoot.getElementById("scdaw-capture-dialog").open,
            false,
          );
          selectedTrackVal = "nonexistent";
          await shadowRoot.getElementById("capture-midi-btn").click();
          shadowRoot.getElementById("capture-dialog-close").click();
          shadowRoot.getElementById("capture-dialog-ok").click();

          // MIDI modal: open, render variants (denied, unsupported, pitch-bend, note, no inputs/outputs, no mappings)
          await shadowRoot.getElementById("midi-btn").click();
          assert.equal(el._midiDialogOpen, true);
          assert.ok(midiCalls.includes("init"));

          const midiBody = shadowRoot.getElementById("midi-dialog-body");

          // Change handlers inside midiDialogBody
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-learn-track",
              value: "master",
            }),
          });
          assert.equal(el._learnForm.param, "volume");
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-learn-track",
              value: "transport",
            }),
          });
          assert.equal(el._learnForm.param, "play");
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-learn-param",
              value: "bpm",
            }),
          });
          assert.equal(el._learnForm.trackId, "transport");
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-learn-mode",
              value: "toggle",
            }),
          });
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-preset-select",
              value: "smc-mixer",
            }),
          });
          midiBody.trigger("change", {
            target: createMockElement("select", {
              id: "midi-preset-bank",
              value: "7",
            }),
          });

          const softCb = createMockElement("input", {
            id: "midi-soft-takeover",
          });
          softCb.checked = false;
          midiBody.trigger("change", { target: softCb });

          const portCb = createMockElement("input", {
            class: "midi-port-toggle",
            "data-port-id": "in1",
          });
          portCb.checked = false;
          midiBody.trigger("change", { target: portCb });

          // Import JSON (valid & invalid)
          const importInput = createMockElement("input", {
            id: "midi-import-mappings-input",
          });
          importInput.files = [
            {
              text: async () =>
                JSON.stringify({ midiMappings: [{ cc: 1, param: "volume" }] }),
            },
          ];
          await midiBody.trigger("change", { target: importInput });
          importInput.files = [{ text: async () => "{bad json" }];
          await midiBody.trigger("change", { target: importInput });
          importInput.files = [];
          await midiBody.trigger("change", { target: importInput });

          // Click handlers inside midiDialogBody: learn, cancel learn, apply preset, export, import trigger, clear, delete mapping
          midiStateVal = {
            ...midiStateVal,
            learning: { active: false, target: null },
          };
          el._learnForm.trackId = "selected";
          await midiBody.trigger("click", {
            target: createMockElement("button", { id: "midi-learn-btn" }),
          });
          assert.equal(midiStateVal.learning.active, true);
          await midiBody.trigger("click", {
            target: createMockElement("button", { id: "midi-learn-btn" }),
          });
          assert.equal(midiStateVal.learning.active, false);

          await midiBody.trigger("click", {
            target: createMockElement("button", {
              id: "midi-apply-preset-btn",
            }),
          });
          await midiBody.trigger("click", {
            target: createMockElement("button", {
              id: "midi-export-mappings-btn",
            }),
          });
          await midiBody.trigger("click", {
            target: createMockElement("button", {
              id: "midi-import-mappings-btn",
            }),
          });
          await midiBody.trigger("click", {
            target: createMockElement("button", {
              id: "midi-clear-mappings-btn",
            }),
          });
          await midiBody.trigger("click", {
            target: createMockElement("button", {
              class: "midi-del-map",
              "data-id": "m1",
            }),
          });

          // Exercise other renderMidiDialogBody branches (denied, unsupported, pitch-bend, note, empty arrays, stale trackId)
          el._learnForm.trackId = "stale-id";
          midiStateVal = {
            status: "denied",
            inputs: [],
            outputs: [],
            lastMessage: {
              portName: "P",
              channel: 1,
              type: "pitch-bend",
              value: 64,
            },
            learning: {
              active: true,
              target: { trackId: "trk-synth", param: "cutoff" },
            },
          };
          projectObj.midiMappings = [];
          el._renderMidiDialogBody();

          midiStateVal = {
            status: "unsupported",
            inputs: [],
            outputs: [],
            lastMessage: {
              portName: "P",
              channel: 2,
              type: "noteon",
              pitch: 60,
              value: 100,
            },
          };
          el._renderMidiDialogBody();

          midiStateVal = {
            status: "unsupported",
            inputs: [],
            outputs: [],
            lastMessage: null,
          };
          el._renderMidiDialogBody();

          // Close MIDI dialog
          shadowRoot.getElementById("midi-dialog-close").click();
          shadowRoot.getElementById("midi-dialog-done").click();
          shadowRoot.getElementById("scdaw-midi-dialog").trigger("close");
          assert.equal(el._midiDialogOpen, false);

          // Disconnect cleans up RAF and effect
          el.disconnectedCallback();
        },
      );
    },
  );
});
