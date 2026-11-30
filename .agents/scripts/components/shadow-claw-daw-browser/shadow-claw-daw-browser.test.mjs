import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createMockShadowRoot } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { createScdawRestorer } from "../../../../test/helpers/create-scdaw-restorer.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { GENRE_TEMPLATES } from "../../shadow-claw-daw-presets/genre-templates.js";
import { INSTRUMENT_PRESETS } from "../../shadow-claw-daw-presets/instrument-presets.js";
import { ShadowClawDawBrowser } from "./shadow-claw-daw-browser.js";

describe("shadow-claw-daw-browser", () => {
  let restoreScdaw;
  beforeEach(() => {
    restoreScdaw = createScdawRestorer();
  });
  afterEach(() => {
    restoreScdaw();
  });

  it("ShadowClawDawBrowser handles tabs, files, search, drag-and-drop, keyboard, and all click actions", async () => {
    // Constructor with attachShadow present
    const origAttach = ShadowClawDawBrowser.prototype.attachShadow;
    let attached = false;
    ShadowClawDawBrowser.prototype.attachShadow = function () {
      attached = true;
      return createMockShadowRoot();
    };
    new ShadowClawDawBrowser();
    assert.equal(attached, true);
    ShadowClawDawBrowser.prototype.attachShadow = origAttach;

    // Guards when shadowRoot is null
    const unmounted = new ShadowClawDawBrowser();
    unmounted.shadowRoot = null;
    unmounted.render();
    unmounted._updateList();
    unmounted._bindItemListeners();

    const commands = [];
    scdaw.sendCommand = async (cmd, args) => {
      commands.push({ cmd, args });
      return { ok: true };
    };
    const loadedFiles = [];
    scdaw.loadProjectFromFs = async (opts) => {
      loadedFiles.push(opts);
    };
    scdaw.listConversations = async () => [
      { groupId: "default", name: "Main", isDefault: true },
      { groupId: "conv-2", name: "Session 2", isDefault: false },
    ];
    scdaw.listConversationFiles = async (gid) =>
      gid === "conv-2"
        ? []
        : [
            {
              name: "beat.scdaw.json",
              format: "json",
              size: 2048,
              isProject: true,
              isAudio: false,
            },
            {
              name: "loop.wav",
              format: "wav",
              size: 0,
              isProject: false,
              isAudio: true,
            },
          ];

    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [
        { id: "t-synth", name: "Lead", kind: "synth" },
        { id: "t-audio", name: "Audio", kind: "audio" },
      ],
    });
    scdaw.selectedTrackId.set("t-synth");

    const browser = new ShadowClawDawBrowser();
    const { shadowRoot } = mountMockComponent(browser);
    browser.connectedCallback();

    // Search input updates list in place
    const searchInput = shadowRoot.querySelector(".search-box");
    searchInput.value = "808";
    searchInput.trigger("input");
    assert.equal(browser._searchQuery, "808");

    // _updateList fallback when .item-list is missing
    shadowRoot.innerHTML = "<div>no list</div>";
    browser._updateList();
    assert.ok(shadowRoot.querySelector(".item-list"));

    // Reset search
    browser._searchQuery = "";
    browser.render();

    // Switch to "files" tab (triggers loadFilesForConversation because !_filesLoaded)
    const filesTab = shadowRoot
      .querySelectorAll(".tab-btn")
      .find((b) => b.dataset.tab === "files");
    filesTab.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(browser._filesLoaded, true);
    assert.ok(shadowRoot.innerHTML.includes("beat.scdaw.json"));

    // Drag & click on file item
    const fileItem = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.type === "files");
    const dtData = {};
    const dt = {
      effectAllowed: "",
      setData(k, v) {
        dtData[k] = v;
      },
    };
    fileItem.trigger("dragstart", { dataTransfer: dt });
    assert.ok(dtData["application/x-scdaw-file"]);
    assert.equal(fileItem.style.opacity, "0.5");
    fileItem.trigger("dragend");
    assert.equal(fileItem.style.opacity, "1.0");

    // Keyboard Enter & Space & non-activating key
    fileItem.trigger("keydown", { key: "Enter" });
    fileItem.trigger("keydown", { key: " " });
    fileItem.trigger("keydown", { key: "Tab" });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(loadedFiles.length, 2);

    // File load error branch
    const origConsoleError = console.error;
    console.error = () => {};
    scdaw.loadProjectFromFs = async () => {
      throw new Error("read failed");
    };
    fileItem.click();
    await new Promise((r) => setTimeout(r, 10));
    console.error = origConsoleError;

    // Conversation select change to empty conversation + refresh button
    const convSelect = shadowRoot.querySelector(".browser-conversation-select");
    convSelect.value = "conv-2";
    convSelect.trigger("change");
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(shadowRoot.innerHTML.includes("No files found"));

    const refreshBtn = shadowRoot.querySelector(".browser-refresh-files-btn");
    refreshBtn.click();
    await new Promise((r) => setTimeout(r, 10));

    // loadFilesForConversation error branch & empty groupId fallback
    scdaw.listConversations = async () => {
      throw new Error("fs unavailable");
    };
    await browser.loadFilesForConversation("");
    assert.deepEqual(browser._conversationFiles, []);

    // Click tab when _filesLoaded is already true, and tab with missing dataset.tab
    const allTab = shadowRoot
      .querySelectorAll(".tab-btn")
      .find((b) => b.dataset.tab === "all");
    allTab.click();
    assert.equal(browser._activeTab, "all");

    const tabWithNoData = shadowRoot.querySelectorAll(".tab-btn")[0];
    delete tabWithNoData.dataset.tab;
    tabWithNoData.click();
    assert.equal(browser._activeTab, "presets");

    // Click genre template item
    const firstGenre = Object.keys(GENRE_TEMPLATES)[0];
    const genreItem = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.name === firstGenre);
    assert.ok(genreItem);
    genreItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "new_project");

    // Drag & click synth preset item (with synth track, with non-synth fallback, and with no tracks)
    const firstPreset = Object.keys(INSTRUMENT_PRESETS)[0];
    const presetItem = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.name === firstPreset);
    assert.ok(presetItem);
    presetItem.trigger("dragstart", { dataTransfer: dt });
    assert.ok(dtData["application/x-scdaw-plugin"].includes('"kind":"preset"'));
    presetItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "apply_preset");
    assert.equal(commands.at(-1).args.trackId, "t-synth");

    // Preset click when only audio track exists (falls back to tracks[0])
    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [{ id: "t-audio", name: "Audio", kind: "audio" }],
    });
    presetItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).args.trackId, "t-audio");

    // Preset click when no tracks exist
    const countBeforeEmpty = commands.length;
    scdaw.project.set({ ...scdaw.project.get(), tracks: [] });
    presetItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.length, countBeforeEmpty);

    // Switch to devices tab
    const devicesTab = shadowRoot
      .querySelectorAll(".tab-btn")
      .find((b) => b.dataset.tab === "devices");
    devicesTab.click();

    // Instrument click on selected non-audio track -> set_instrument
    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [
        { id: "t-synth", name: "Lead", kind: "synth" },
        { id: "t-audio", name: "Audio", kind: "audio" },
      ],
    });
    scdaw.selectedTrackId.set("t-synth");

    const inst808 = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.kind === "808");
    inst808.trigger("dragstart", { dataTransfer: dt });
    inst808.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "set_instrument");
    assert.equal(commands.at(-1).args.instrument, "808");

    // Instrument click when selected track is audio -> add_track (synth and drums)
    scdaw.selectedTrackId.set("t-audio");
    inst808.innerText = "808 Sub Bass";
    inst808.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "add_track");
    assert.equal(commands.at(-1).args.kind, "synth");

    const drumsItem = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.kind === "drums");
    drumsItem.innerText = "Playfield";
    drumsItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "add_track");
    assert.equal(commands.at(-1).args.kind, "drums");

    // FX item drag & click (selected track, fallback to tracks[0], and empty tracks)
    const fxItem = shadowRoot
      .querySelectorAll(".browser-item")
      .find((el) => el.dataset.fxType === "delay");
    fxItem.trigger("dragstart", { dataTransfer: dt });
    assert.ok(
      dtData["application/x-scdaw-plugin"].includes('"kind":"audio_fx"'),
    );
    fxItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).cmd, "manage_fx");
    assert.equal(commands.at(-1).args.fxType, "delay");

    scdaw.selectedTrackId.set("non-existent");
    fxItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.at(-1).args.trackId, "t-synth");

    const beforeEmptyFx = commands.length;
    scdaw.project.set({ ...scdaw.project.get(), tracks: [] });
    fxItem.click();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(commands.length, beforeEmptyFx);

    // Dragstart fallback when kind is empty, category has no "FX", and type !== "presets"
    fxItem.dataset.category = "Misc";
    fxItem.trigger("dragstart", { dataTransfer: null });
    assert.equal(fxItem.style.opacity, "0.5");
  });
});
