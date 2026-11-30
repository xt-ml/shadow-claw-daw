import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawMixer } from "./shadow-claw-daw-mixer.js";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawMixer: lifecycle, meters, sync, MIDI learn, faders, knobs, mute/solo/reset, wheel", async () => {
  await withBrowserGlobals({}, async ({ flushRaf }) => {
    const commands = [];
    const liveCalls = [];
    const selected = [];
    const midiLearns = [];
    let midiLearningActive = false;

    const projectObj = {
      tracks: [
        {
          id: "t1",
          name: "Drums",
          kind: "drums",
          volume: 0.8,
          pan: -0.2,
          mute: false,
          solo: false,
          sends: [
            { targetTrackId: "t2", level: 0.4 },
            { targetTrackId: "missing", level: 0.2 },
          ],
          fx: [{ type: "compressor" }],
        },
        {
          id: "t2",
          name: "Audio Vox",
          kind: "audio",
          volume: 1.0,
          pan: 0.3,
          mute: true,
          solo: true,
          fx: [],
        },
        {
          id: "t3",
          name: "Synth",
          kind: "synth",
          volume: 0.7,
          pan: 0,
          mute: false,
          solo: false,
          fx: [{ type: "maximizer" }],
        },
      ],
      master: { volume: 0.85 },
    };

    await withPatched(
      scdaw,
      {
        project: { get: () => projectObj },
        getProject: () => projectObj,
        selectedTrackId: { get: () => "t1" },
        liveRevision: { get: () => 1 },
        selectTrack: (id) => selected.push(id),
        getLevels: () => ({
          master: { peakDb: -1, clipping: true },
          tracks: {
            t1: { peakDb: -3, clipping: false },
            t2: { peakDb: -15, clipping: false },
            t3: { peakDb: -40, clipping: false },
          },
        }),
        midi: {
          state: {
            get: () => ({
              learning: midiLearningActive
                ? { active: true, target: { param: "volume" } }
                : { active: false },
            }),
          },
          startMidiLearn: (t) => {
            midiLearns.push(t);
            midiLearningActive = true;
          },
          cancelMidiLearn: () => {
            midiLearns.push("cancel");
            midiLearningActive = false;
          },
        },
        sendCommand: (c, a) => commands.push([c, a]),
        setLiveTrackParam: (id, p) => liveCalls.push(["liveTrack", id, p]),
        commitLiveTrackParam: (id) => liveCalls.push(["commitTrack", id]),
        setLiveMasterParam: (p) => liveCalls.push(["liveMaster", p]),
        commitLiveMasterParam: () => liveCalls.push(["commitMaster"]),
      },
      async () => {
        const el = new ShadowClawDawMixer();
        // Null shadowRoot guards
        el.shadowRoot = null;
        el._drawMeters();
        el._syncProject(projectObj);
        el._syncLearnButton();
        el.render();

        const { shadowRoot } = mountMockComponent(el);
        el.connectedCallback();
        flushRaf();

        // Sync project in place
        projectObj.tracks[0].name = "Drums Updated";
        projectObj.tracks[0].volume = 0.9;
        projectObj.tracks[0].pan = 0.1;
        projectObj.master.volume = 0.75;
        el._syncProject(projectObj);

        // Strip click selects track; button click ignored
        const strips = shadowRoot.querySelectorAll(".strip[data-track]");
        strips[0].click();
        strips[0].trigger("click", { target: createMockElement("button") });
        assert.deepEqual(selected, ["t1"]);

        // Learn mode toggle on & cancel
        const learnBtn = shadowRoot.getElementById("mixer-learn-btn");
        learnBtn.click(); // enables _learnMode
        assert.equal(el._learnMode, true);
        // Click controls in learn mode
        shadowRoot.querySelector(".track-vol").click();
        assert.equal(midiLearningActive, true);
        learnBtn.click(); // cancels midi learn
        assert.equal(midiLearningActive, false);

        // Contextmenu learn on vol, knob, mute, solo, master
        shadowRoot.querySelector(".track-vol").trigger("contextmenu");
        shadowRoot.querySelector("shadow-claw-daw-knob").trigger("contextmenu");
        shadowRoot.querySelector(".mute-btn").trigger("contextmenu");
        shadowRoot.querySelector(".solo-btn").trigger("contextmenu");
        shadowRoot.getElementById("master-fader").trigger("contextmenu");
        midiLearningActive = false;

        // Learn mode click on knob, mute, solo, master
        el._learnMode = true;
        shadowRoot.querySelector("shadow-claw-daw-knob").click();
        el._learnMode = true;
        shadowRoot.querySelector(".mute-btn").click();
        el._learnMode = true;
        shadowRoot.querySelector(".solo-btn").click();
        el._learnMode = true;
        shadowRoot.getElementById("master-fader").click();
        el._learnMode = false;

        // Track vol input/change/dblclick (live & fallback)
        const trackVol = shadowRoot.querySelector(".track-vol");
        trackVol.trigger("input", { target: { value: "100" } });
        trackVol.trigger("change", { target: { value: "100" } });
        trackVol.trigger("dblclick");

        // Master fader input/change/dblclick
        const masterFader = shadowRoot.getElementById("master-fader");
        masterFader.trigger("input", { target: { value: "70" } });
        masterFader.trigger("change", { target: { value: "70" } });
        masterFader.trigger("dblclick");

        // Pan knob input/change/reset
        const knob = shadowRoot.querySelector("shadow-claw-daw-knob");
        knob.trigger("input", { detail: { value: 0.5 } });
        knob.trigger("change", { detail: { value: 0.5 } });
        knob.trigger("reset");

        // Mute / Solo / Reset track buttons
        shadowRoot.querySelector(".mute-btn").click();
        shadowRoot.querySelector(".solo-btn").click();
        shadowRoot.querySelector(".reset-track-btn").click();

        // Meter-fader-row wheel delegation (track & master)
        const rows = shadowRoot.querySelectorAll(".meter-fader-row");
        const sliders = shadowRoot.querySelectorAll(".vol-slider");
        rows[0].querySelector = () => sliders[0];
        rows[0].trigger("wheel", {
          deltaY: -10,
          target: createMockElement("canvas"),
        });
        const lastRow = rows[rows.length - 1];
        lastRow.querySelector = () => masterFader;
        lastRow.trigger("wheel", {
          deltaY: -10,
          target: createMockElement("canvas"),
        });

        // Fallback without live param setters
        await withPatched(
          scdaw,
          {
            setLiveTrackParam: undefined,
            commitLiveTrackParam: undefined,
            setLiveMasterParam: undefined,
            commitLiveMasterParam: undefined,
          },
          () => {
            trackVol.trigger("input", { target: { value: "85" } });
            trackVol.trigger("change", { target: { value: "85" } });
            masterFader.trigger("input", { target: { value: "65" } });
            masterFader.trigger("change", { target: { value: "65" } });
            knob.trigger("change", { detail: { value: -0.2 } });
            rows[0].trigger("wheel", {
              deltaY: 10,
              target: createMockElement("canvas"),
            });
            lastRow.trigger("wheel", {
              deltaY: 10,
              target: createMockElement("canvas"),
            });
          },
        );

        assert.ok(commands.some(([c]) => c === "set_track"));
        assert.ok(commands.some(([c]) => c === "set_master"));
        assert.ok(commands.some(([c]) => c === "reset_track"));
        assert.ok(commands.some(([c]) => c === "reset_param"));
        el.disconnectedCallback();
      },
    );
  });
});
