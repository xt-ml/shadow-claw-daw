import test from "node:test";
import assert from "node:assert/strict";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { PPQN } from "../../shadow-claw-daw/ppqn.js";
import { ShadowClawDawWaveEditor } from "./shadow-claw-daw-wave-editor.js";
import { makeSine } from "../../../../test/helpers/studio-helpers.mjs";
import { makeFakeAudioBuffer } from "../../../../test/helpers/studio-helpers.mjs";
import { withPatched } from "../../../../test/helpers/studio-helpers.mjs";
import { flushMicrotasks } from "../../../../test/helpers/studio-helpers.mjs";

test("ShadowClawDawWaveEditor: lifecycle, playhead loop, views, DSP/edit actions, DnD, pointer & keyboard", async () => {
  const origProject = scdaw.getProject();
  const origSelected = scdaw.selectedTrackId.get();
  const commands = [];
  const errors = [];
  const imported = [];
  const rafCallbacks = [];
  let cancelledRafId = null;

  const samplePcm = makeSine(220, 8000, 2.0, 0.7);
  const sampleBuf = makeFakeAudioBuffer([samplePcm, samplePcm], 8000);

  const clip1 = {
    id: "clip-1",
    name: "Vocal Take",
    sampleKey: "vox-1",
    time: 0,
    duration: 4, // 2s at 120bpm
    offset: 0,
    muted: false,
    gainEnvelope: [
      { time: 0.2, value: 1.0 },
      { time: 1.0, value: 1.2 },
    ],
  };
  const clip2 = {
    id: "clip-2",
    name: "Guitar Chop",
    sample: "gtr-1",
    time: 4,
    duration: 2,
    offset: 0,
    muted: true,
    gainEnvelope: [],
  };
  const project = {
    bpm: 120,
    lengthBars: 4,
    signature: [4, 4],
    tracks: [
      { id: "t-midi", name: "Synth", kind: "synth", notes: [] },
      {
        id: "t-audio",
        name: "Audio 1",
        kind: "audio",
        audioClips: [clip1, clip2],
      },
    ],
  };

  let engineState = { playing: true, positionPpqn: PPQN.Quarter };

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
    },
    async () => {
      await withPatched(
        scdaw,
        {
          getProject: () => project,
          getState: () => engineState,
          getExactPlayheadPpqn: () => engineState.positionPpqn,
          getSample: () => sampleBuf,
          sendCommand: async (cmd, args) => {
            commands.push({ cmd, args });
            if (cmd === "generate_audio_clip") {
              return { ok: true, clipId: "clip-gen-1" };
            }
            return { ok: true };
          },
          reportError: (err, opts) => errors.push({ err, opts }),
          importAudioFile: async (tid, file, opts) => {
            imported.push({ tid, file, opts });
            return { clipId: "clip-drop-1" };
          },
        },
        async () => {
          scdaw.project.set(project);
          scdaw.selectedTrackId.set("t-audio");

          // Verify attachShadow branch in constructor
          const origAttach = ShadowClawDawWaveEditor.prototype.attachShadow;
          ShadowClawDawWaveEditor.prototype.attachShadow = function () {
            this._attached = true;
          };
          try {
            const w2 = new ShadowClawDawWaveEditor();
            assert.equal(w2._attached, true);
          } finally {
            if (origAttach)
              ShadowClawDawWaveEditor.prototype.attachShadow = origAttach;
            else delete ShadowClawDawWaveEditor.prototype.attachShadow;
          }

          const ed = new ShadowClawDawWaveEditor();
          mountMockComponent(ed);
          ed.connectedCallback();

          assert.ok(ed.shadowRoot.innerHTML.includes("Wave Editor"));
          assert.ok(rafCallbacks.length >= 1);

          // Exercise playhead loop: first tick updates, second tick with same position is no-op, third tick stopped hides marker
          rafCallbacks[0]();
          const ph = ed.shadowRoot.getElementById("wave-playhead");
          assert.equal(ph.style.display, "block");
          rafCallbacks[rafCallbacks.length - 1](); // same ppqn & playing -> no-op
          engineState = { playing: false, positionPpqn: 0 };
          rafCallbacks[rafCallbacks.length - 1]();
          assert.equal(ph.style.display, "none");

          // _updatePlayhead without getExactPlayheadPpqn and without _lastView
          await withPatched(
            scdaw,
            { getExactPlayheadPpqn: undefined },
            async () => {
              engineState = { playing: true, positionPpqn: PPQN.Quarter };
              ed._updatePlayhead();
              assert.equal(ph.style.display, "block");
            },
          );
          const savedLastView = ed._lastView;
          ed._lastView = null;
          ed._updatePlayhead();
          assert.equal(ph.style.display, "none");
          ed._lastView = savedLastView;

          // View controls: zoom in/out/reset, ZC toggle, env toggle, view mode (spectrogram, split, waveform), palette, scale, spectrum toggle
          ed.shadowRoot.getElementById("wave-zoom-in").click();
          assert.equal(ed._zoom, 2);
          ed.shadowRoot.getElementById("wave-zoom-out").click();
          assert.equal(ed._zoom, 1);
          ed.shadowRoot.getElementById("wave-zoom-in").click();
          ed.shadowRoot.getElementById("wave-zoom-reset").click();
          assert.equal(ed._zoom, 1);

          ed.shadowRoot.getElementById("wave-zc-toggle").click();
          assert.equal(ed._zeroCrossingSnap, false);
          ed.shadowRoot.getElementById("wave-zc-toggle").click();
          assert.equal(ed._zeroCrossingSnap, true);

          ed.shadowRoot.getElementById("wave-env-toggle").click();
          assert.equal(ed._envelopeMode, true);
          ed.shadowRoot.getElementById("wave-env-toggle").click();
          assert.equal(ed._envelopeMode, false);

          const viewSel = ed.shadowRoot.getElementById("wave-view-select");
          viewSel.value = "spectrogram";
          viewSel.trigger("change");
          assert.equal(ed._viewMode, "spectrogram");
          assert.match(ed.shadowRoot.innerHTML, /scdaw-wave__svg--spectrogram/);

          const viewSel2 = ed.shadowRoot.getElementById("wave-view-select");
          viewSel2.value = "split";
          viewSel2.trigger("change");
          assert.equal(ed._viewMode, "split");
          assert.match(ed.shadowRoot.innerHTML, /scdaw-wave__svg--spectrogram/);

          const palSel = ed.shadowRoot.getElementById("wave-palette-select");
          palSel.value = "grayscale";
          palSel.trigger("change");
          assert.equal(ed._palette, "grayscale");

          const scaleSel = ed.shadowRoot.getElementById("wave-scale-select");
          scaleSel.value = "mel";
          scaleSel.trigger("change");
          assert.equal(ed._specScale, "mel");

          ed.shadowRoot.getElementById("wave-spectrum-toggle").click();
          assert.equal(ed._showSpectrum, true);
          assert.match(ed.shadowRoot.innerHTML, /shadow-claw-daw-spectrum/);
          ed.shadowRoot.getElementById("wave-spectrum-toggle").click();
          assert.equal(ed._showSpectrum, false);

          // Switch back to waveform view
          const viewSel3 = ed.shadowRoot.getElementById("wave-view-select");
          viewSel3.value = "waveform";
          viewSel3.trigger("change");

          // Clip select change
          const clipSel = ed.shadowRoot.getElementById("wave-clip-select");
          clipSel.value = "clip-2";
          clipSel.trigger("change");
          assert.equal(ed._selectedClipId, "clip-2");
          assert.match(ed.shadowRoot.innerHTML, /Unmute/);

          // Switch back to clip-1
          const clipSel2 = ed.shadowRoot.getElementById("wave-clip-select");
          clipSel2.value = "clip-1";
          clipSel2.trigger("change");
          assert.equal(ed._selectedClipId, "clip-1");

          // Generate audio clip button
          const genSel = ed.shadowRoot.getElementById("wave-gen-select");
          genSel.value = "noise";
          ed.shadowRoot.getElementById("wave-gen-btn").click();
          await flushMicrotasks();
          assert.equal(commands.at(-1).cmd, "generate_audio_clip");
          assert.equal(commands.at(-1).args.generator, "noise");
          assert.equal(ed._selectedClipId, "clip-gen-1");

          // Restore clip-1 as selected
          ed._selectedClipId = "clip-1";
          ed.render();

          // All DSP processor buttons (first without selection, then with selection)
          const dspBtns = ed.shadowRoot.querySelectorAll(".wave-dsp-btn");
          assert.ok(dspBtns.length >= 16);
          for (const btn of dspBtns) {
            btn.click();
          }
          await flushMicrotasks();
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" && c.args.effect === "amplify",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" && c.args.effect === "loudness",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" && c.args.effect === "normalize",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" &&
                c.args.effect === "change_tempo",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" &&
                c.args.effect === "change_pitch",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" &&
                c.args.effect === "change_speed",
            ),
          );
          assert.ok(
            commands.some(
              (c) =>
                c.cmd === "process_audio_clip" &&
                c.args.effect === "truncate_silence",
            ),
          );

          // Edit operations without selection (split, split_at_silences, duplicate, mute) & Add Label
          ed.shadowRoot.querySelector('.wave-op-btn[data-op="split"]').click();
          ed.shadowRoot
            .querySelector('.wave-op-btn[data-op="duplicate"]')
            .click();
          ed.shadowRoot.querySelector('.wave-op-btn[data-op="mute"]').click();
          ed.shadowRoot.getElementById("wave-add-label-btn").click();
          await flushMicrotasks();
          assert.ok(commands.some((c) => c.cmd === "split_audio_clip"));
          assert.ok(commands.some((c) => c.cmd === "duplicate_audio_clip"));
          assert.ok(commands.some((c) => c.cmd === "silence_audio_clip"));
          assert.ok(commands.some((c) => c.cmd === "add_label"));

          // Pointer selection drag (with ZC snap ON)
          const stage = ed.shadowRoot.getElementById("wave-stage");
          stage.trigger("pointermove", { clientX: 100 }); // not dragging -> no-op
          stage.trigger("pointerup"); // not dragging -> no-op
          stage.trigger("pointerdown", {
            clientX: 60,
            clientY: 80,
            pointerId: 1,
          });
          stage.trigger("pointermove", {
            clientX: 300,
            clientY: 80,
            pointerId: 1,
          });
          stage.trigger("pointerup", { pointerId: 1 });
          assert.ok(ed._selection && ed._selection.lengthSec > 0);

          // DSP button with active selection
          ed.shadowRoot
            .querySelector('.wave-dsp-btn[data-effect="reverse"]')
            .click();
          await flushMicrotasks();
          assert.ok(commands.at(-1).args.startSec !== null);

          // Add label with active selection
          ed.shadowRoot.getElementById("wave-add-label-btn").click();
          await flushMicrotasks();
          assert.ok(
            commands.at(-1).args.endBeat > commands.at(-1).args.startBeat,
          );

          // Edit operations with active selection: split, silence_range, trim, split_at_silences
          ed.shadowRoot.querySelector('.wave-op-btn[data-op="split"]').click();
          ed.shadowRoot
            .querySelector('.wave-op-btn[data-op="silence_range"]')
            .click();
          await flushMicrotasks();
          assert.ok(commands.some((c) => c.cmd === "silence_clip_range"));

          // Set selection again for trim
          ed._selection = { startSec: 0.2, endSec: 1.0, lengthSec: 0.8 };
          ed.render();
          ed.shadowRoot.querySelector('.wave-op-btn[data-op="trim"]').click();
          await flushMicrotasks();
          assert.ok(commands.some((c) => c.cmd === "trim_audio_clip"));

          ed.shadowRoot
            .querySelector('.wave-op-btn[data-op="split_at_silences"]')
            .click();
          await flushMicrotasks();
          assert.ok(commands.some((c) => c.cmd === "split_at_silences"));

          // Keyboard interactions: 'z' snaps selection, 'Escape' clears selection
          ed._selection = { startSec: 0.2, endSec: 0.8, lengthSec: 0.6 };
          ed.render();
          const stageKb = ed.shadowRoot.getElementById("wave-stage");
          stageKb.trigger("keydown", { key: "z" });
          assert.ok(ed._selection && ed._selection.lengthSec > 0);
          ed.shadowRoot
            .getElementById("wave-stage")
            .trigger("keydown", { key: "Escape" });
          assert.equal(ed._selection, null);

          // Envelope mode: click stage to add envelope point
          ed._envelopeMode = true;
          ed.render();
          ed.shadowRoot.getElementById("wave-stage").trigger("pointerdown", {
            clientX: 240,
            clientY: 60,
            pointerId: 2,
          });
          await flushMicrotasks();
          assert.equal(commands.at(-1).cmd, "set_clip_gain_envelope");
          assert.ok(commands.at(-1).args.point);
          ed._envelopeMode = false;

          // Envelope point drag: pointerdown on .scdaw-wave__env-point -> pointermove -> pointerup
          ed.render();
          const envPt = ed.shadowRoot.querySelector(".scdaw-wave__env-point");
          assert.ok(envPt);
          const stageEnv = ed.shadowRoot.getElementById("wave-stage");
          stageEnv.trigger("pointerdown", {
            target: envPt,
            clientX: 100,
            clientY: 80,
            pointerId: 3,
          });
          stageEnv.trigger("pointermove", {
            clientX: 200,
            clientY: 50,
            pointerId: 3,
          });
          // Note: pointermove re-renders, so pointerup on stageEnv finishes the drag
          stageEnv.trigger("pointerup", { pointerId: 3 });
          await flushMicrotasks();
          assert.equal(commands.at(-1).cmd, "set_clip_gain_envelope");
          assert.ok(Array.isArray(commands.at(-1).args.points));

          // Drag-and-drop audio import
          const stageDnd = ed.shadowRoot.getElementById("wave-stage");
          stageDnd.trigger("dragover");
          assert.ok(
            stageDnd.classList.contains("scdaw-wave__stage--drop-target"),
          );
          stageDnd.trigger("dragleave");
          assert.ok(
            !stageDnd.classList.contains("scdaw-wave__stage--drop-target"),
          );
          // Drop with no audio files -> no-op
          stageDnd.trigger("drop", { dataTransfer: { files: [] } });
          assert.equal(imported.length, 0);
          // Drop with audio file -> imports
          const fakeWav = { name: "kick.wav", type: "audio/wav" };
          stageDnd.trigger("drop", { dataTransfer: { files: [fakeWav] } });
          await flushMicrotasks();
          assert.equal(imported.length, 1);
          assert.equal(ed._selectedClipId, "clip-drop-1");

          // _runAction error branches (Error instance & non-Error)
          await ed._runAction("Test Err", async () => {
            throw new Error("DSP boom");
          });
          assert.equal(ed._statusMessage, "DSP boom");
          assert.equal(errors.length, 1);

          await ed._runAction("Test NonErr", async () => {
            throw "plain failure";
          });
          assert.equal(ed._statusMessage, "Failed: Test NonErr");
          assert.equal(errors.length, 2);

          // Empty state (no audio tracks / no clips)
          project.tracks = [{ id: "t-midi", name: "Synth", kind: "synth" }];
          ed.render();
          assert.match(
            ed.shadowRoot.innerHTML,
            /Select an audio track or generate\/import an audio clip/,
          );
          // Clicking disabled buttons with no clip hits early return guards
          ed.shadowRoot.querySelector(".wave-dsp-btn").click();
          ed.shadowRoot.querySelector(".wave-op-btn").click();
          ed.shadowRoot.getElementById("wave-add-label-btn").click();

          // Audio track with empty audioClips array
          project.tracks = [
            { id: "t-a1", name: "Empty Audio", kind: "audio", audioClips: [] },
          ];
          scdaw.selectedTrackId.set("t-other");
          ed.render();
          assert.equal(ed._resolveActiveClip().clip, null);

          // Render/attachListeners with null shadowRoot
          const savedSR = ed.shadowRoot;
          ed.shadowRoot = null;
          ed.render();
          ed._attachListeners({});
          ed._updatePlayhead();
          ed._updateStatusEl();
          ed.shadowRoot = savedSR;

          // Disconnect cleans up rAF, swipe guard, and effect
          ed.disconnectedCallback();
          assert.ok(cancelledRafId !== null);
          ed.disconnectedCallback();

          scdaw.project.set(origProject);
          scdaw.selectedTrackId.set(origSelected);
        },
      );
    },
  );
});
