import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawTimeline } from "./shadow-claw-daw-timeline.js";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawTimeline: render, labels, tracks, clips, automation, ruler scrub, end handle, drop", async () => {
  await withBrowserGlobals({}, async ({ flushRaf }) => {
    const commands = [];
    const seeks = [];
    const selectedTracks = [];
    const importedFiles = [];
    const reportedErrors = [];
    let importShouldThrow = false;

    const projectObj = {
      bpm: 120,
      swing: 0,
      lengthBars: 4,
      signature: [4, 4],
      labels: [
        {
          id: "lb1",
          title: "Intro",
          startBeat: 0,
          endBeat: 4,
          color: "#38bdf8",
        },
        { id: "lb2", title: "Drop", startBeat: 8, endBeat: 8 },
      ],
      tracks: [
        {
          id: "t-drums",
          name: "Drums",
          kind: "drums",
          mute: false,
          solo: true,
          recordArm: false,
          notes: [{ pitch: 36, time: 0 }],
          automation: {
            volume: [
              { time: 0, value: 0.8 },
              { time: 4, value: 1.2 },
            ],
          },
        },
        {
          id: "t-synth",
          name: "Lead",
          kind: "synth",
          mute: true,
          solo: false,
          recordArm: true,
          notes: [],
          automation: {
            pan: [{ time: 1, value: -0.5 }],
            cutoff: [{ time: 2, value: 5000 }],
          },
        },
        {
          id: "t-audio",
          name: "Vox",
          kind: "audio",
          mute: false,
          solo: false,
          recordArm: false,
          notes: [],
          audioClips: [
            {
              id: "ac1",
              name: "Take 1",
              time: 0,
              duration: 4,
              offset: 0,
              sampleKey: "s1",
              fadeIn: 0.2,
              fadeOut: 0.2,
            },
            {
              id: "ac2",
              name: "Take 2",
              time: 2,
              duration: 4,
              offset: 0,
              muted: true,
            },
          ],
        },
        {
          id: "t-audio-empty",
          name: "Empty Audio",
          kind: "audio",
          mute: false,
          solo: false,
          notes: [],
          audioClips: [],
        },
      ],
    };

    let stateObj = { positionPpqn: 480 };
    const midiLearns = [];

    await withPatched(
      scdaw,
      {
        project: { get: () => projectObj },
        getProject: () => projectObj,
        getState: () => stateObj,
        selectedTrackId: { get: () => "t-drums" },
        liveRevision: { get: () => 1 },
        selectTrack: (id) => selectedTracks.push(id),
        seek: (p) => seeks.push(p),
        getSample: (key) =>
          key === "s1"
            ? {
                getChannelData: () =>
                  new Float32Array([0, 0.5, -0.5, 0.8, -0.2, 0.1]),
              }
            : null,
        sendCommand: async (cmd, args) => {
          commands.push([cmd, args]);
          return { ok: true };
        },
        importAudioFile: async (id, file, opts) => {
          if (importShouldThrow) throw new Error("decode fail");
          importedFiles.push([id, file, opts]);
        },
        reportError: (e, o) => reportedErrors.push([e, o]),
        midi: { startMidiLearn: (t) => midiLearns.push(t) },
      },
      async () => {
        const el = new ShadowClawDawTimeline();
        // Null shadowRoot guards
        el.shadowRoot = null;
        el._syncTrackCounts(projectObj);
        el._updatePlayhead(480);
        el.render();
        assert.equal(el._computeRenderSignature(null, null), "");

        const { shadowRoot } = mountMockComponent(el);
        el._expandedAutomation.add("t-drums");
        el._expandedAutomation.add("t-synth");
        el._selectedAutoParam.set("t-synth", "pan");

        el.connectedCallback();
        flushRaf();
        stateObj = { positionPpqn: 960 };
        flushRaf();

        // _syncTrackCounts updates in place
        projectObj.tracks[0].notes.push({ pitch: 38, time: 1 });
        el._syncTrackCounts(projectObj);

        // Header buttons: add-drums, add-synth, add-audio, add-bar, add-label, clear-labels, snap cycle
        shadowRoot.getElementById("add-drums-btn").click();
        shadowRoot.getElementById("add-synth-btn").click();
        shadowRoot.getElementById("add-audio-btn").click();
        shadowRoot
          .getElementById("timeline-add-bar-btn")
          .trigger("click", { shiftKey: true });
        shadowRoot.getElementById("timeline-add-label-btn").click();
        shadowRoot.getElementById("timeline-clear-labels-btn").click();
        assert.ok(
          commands.some(([c, a]) => c === "add_track" && a.kind === "drums"),
        );
        assert.ok(
          commands.some(([c, a]) => c === "add_track" && a.kind === "synth"),
        );
        assert.ok(
          commands.some(([c, a]) => c === "add_track" && a.kind === "audio"),
        );
        assert.ok(commands.some(([c]) => c === "add_label"));
        assert.ok(commands.some(([c]) => c === "clear_labels"));

        // Label click (seek & remove) and keydown (Enter, Delete)
        const labelItems = shadowRoot.querySelectorAll(
          ".scdaw-timeline__label-item",
        );
        assert.equal(labelItems.length, 2);
        labelItems[0].click();
        labelItems[0].trigger("click", {
          target: createMockElement("button", { "data-remove-label": "lb1" }),
        });
        labelItems[0].trigger("keydown", { key: "Enter" });
        labelItems[0].trigger("keydown", { key: "Delete" });
        assert.ok(seeks.length >= 2);
        assert.ok(
          commands.some(
            ([c, a]) => c === "remove_label" && a.labelId === "lb1",
          ),
        );

        // Track row click, mute/solo/record-arm click & contextmenu, delete track, nudge up/down
        const rows = shadowRoot.querySelectorAll(".track-row");
        rows[0].click();
        rows[0].trigger("click", { target: createMockElement("button") }); // ignored
        assert.deepEqual(selectedTracks, ["t-drums"]);

        const armBtn = shadowRoot.querySelector(".record-arm-btn");
        armBtn.click();
        armBtn.trigger("contextmenu");
        const muteBtn = shadowRoot.querySelector(".mute-btn");
        muteBtn.click();
        muteBtn.trigger("contextmenu");
        const soloBtn = shadowRoot.querySelector(".solo-btn");
        soloBtn.click();
        soloBtn.trigger("contextmenu");
        assert.equal(midiLearns.length, 3);

        await shadowRoot.querySelector(".delete-track-btn").click();
        assert.ok(commands.some(([c]) => c === "remove_track"));

        shadowRoot.querySelectorAll(".scdaw-timeline__nudge-btn")[1].click();
        assert.ok(commands.some(([c]) => c === "move_track"));

        // Import audio button (mock document.createElement returns mock input)
        const origCreate = document.createElement;
        let createdInput = null;
        document.createElement = (tag) => {
          const elem = origCreate(tag);
          if (tag === "input") createdInput = elem;
          return elem;
        };
        shadowRoot.querySelector(".import-audio-btn").click();
        assert.ok(createdInput);
        createdInput.files = [{ name: "vox.wav", type: "audio/wav" }];
        await createdInput.onchange();
        document.createElement = origCreate;
        assert.equal(importedFiles.length, 1);

        // Drag and drop on audio lane (success, empty, and error)
        const audioLane = shadowRoot.querySelector(
          '.scdaw-timeline__lane[data-kind="audio"]',
        );
        audioLane.trigger("dragover");
        assert.equal(
          audioLane.classList.contains("scdaw-timeline__lane--drop-target"),
          true,
        );
        audioLane.trigger("dragleave");
        assert.equal(
          audioLane.classList.contains("scdaw-timeline__lane--drop-target"),
          false,
        );
        await audioLane.trigger("drop", { dataTransfer: { files: [] } });
        await audioLane.trigger("drop", {
          clientX: 150,
          dataTransfer: { files: [{ name: "loop.wav", type: "audio/wav" }] },
        });
        assert.equal(importedFiles.length, 2);
        importShouldThrow = true;
        await audioLane.trigger("drop", {
          clientX: 150,
          dataTransfer: { files: [{ name: "bad.wav", type: "audio/wav" }] },
        });
        importShouldThrow = false;
        assert.equal(reportedErrors.length, 1);

        // Ruler scrub
        const ruler = shadowRoot.querySelector(".ruler-container");
        ruler.trigger("pointerdown", { clientX: 100, pointerId: 1 });
        ruler.trigger("pointermove", { clientX: 200, pointerId: 1 });
        ruler.trigger("pointerup", { pointerId: 1 });
        ruler.trigger("pointermove", { clientX: 250, pointerId: 1 }); // ignored after up

        // End handle pointer drag + keyboard arrows
        const endHandle = shadowRoot.getElementById("timeline-end-handle");
        endHandle.trigger("pointerdown", { clientX: 300, pointerId: 1 });
        endHandle.trigger("pointermove", { clientX: 450, pointerId: 1 });
        endHandle.trigger("pointerup", { pointerId: 1 });
        endHandle.trigger("keydown", { key: "ArrowRight", shiftKey: true });
        endHandle.trigger("keydown", { key: "ArrowLeft" });
        endHandle.trigger("keydown", { key: "Escape" });

        // Automation controls: clear, click lane (volume, pan, cutoff), click point to delete, param select, toggle auto
        shadowRoot.querySelector(".clear-auto-btn").click();
        const autoLanes = shadowRoot.querySelectorAll(".auto-lane");
        autoLanes[0].trigger("click", { clientX: 100, clientY: 20 }); // volume
        autoLanes[1].trigger("click", { clientX: 100, clientY: 20 }); // pan
        // Click existing point to delete
        autoLanes[0].trigger("click", {
          target: createMockElement("circle", {
            class: "auto-point",
            "data-track": "t-drums",
            "data-param": "volume",
            "data-time": "0",
          }),
        });

        // Switch synth automation param to cutoff and re-render + click lane
        const autoSel = shadowRoot.querySelectorAll(".auto-param-select")[1];
        autoSel.value = "cutoff";
        autoSel.trigger("change");
        shadowRoot
          .querySelectorAll(".auto-lane")[1]
          .trigger("click", { clientX: 50, clientY: 10 });

        // Toggle automation off & cycle snap mode
        shadowRoot.querySelector(".auto-btn").click();
        shadowRoot.getElementById("timeline-snap-btn").click(); // beat -> bar
        shadowRoot.getElementById("timeline-snap-btn").click(); // bar -> off
        shadowRoot.getElementById("timeline-snap-btn").click(); // off -> beat

        // Clip callbacks via keyboard on rendered audio clip
        const renderedClip = shadowRoot.querySelector(
          ".scdaw-timeline__clip--audio[data-clip]",
        );
        renderedClip.trigger("keydown", { key: "ArrowRight" });
        renderedClip.trigger("keydown", { key: "s" });
        renderedClip.trigger("keydown", { key: "d" });
        renderedClip.trigger("keydown", { key: "m" });
        renderedClip.trigger("keydown", { key: "Delete" });

        el.disconnectedCallback();
      },
    );
  });
});
