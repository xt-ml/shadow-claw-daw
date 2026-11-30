import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawWorkbench } from "./shadow-claw-daw-workbench.js";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { withPatched } from "../../../../test/helpers/browser-component-helpers.mjs";

test("ShadowClawDawWorkbench: lifecycle, views, resize, modals, import/export, drop, URL params, confirmDialog", async () => {
  let resizeCb = null;
  class MockResizeObserver {
    constructor(cb) {
      resizeCb = cb;
      this.observed = [];
    }
    observe(target) {
      this.observed.push(target);
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  let launchConsumer = null;
  class MockLaunchParams {}
  MockLaunchParams.prototype.files = [];

  await withBrowserGlobals(
    {
      ResizeObserver: MockResizeObserver,
      window: {
        innerWidth: 1280,
        innerHeight: 800,
        location: {
          href: "https://example.com/daw",
          origin: "https://example.com",
          pathname: "/daw",
          search: "",
          hash: "",
        },
        history: { replaceState() {} },
        confirm: () => true,
        LaunchParams: MockLaunchParams,
        launchQueue: {
          setConsumer(fn) {
            launchConsumer = fn;
          },
        },
      },
      navigator: {
        clipboard: {
          writeText: async () => {},
        },
      },
    },
    async () => {
      const commands = [];
      const engineCalls = [];
      const projectObj = {
        name: "My Song!",
        bpm: 124,
        swing: 0,
        lengthBars: 4,
        signature: [4, 4],
        tracks: [
          {
            id: "t1",
            name: "Audio 1",
            kind: "audio",
            notes: [],
            audioClips: [],
          },
        ],
      };
      let stateObj = {
        positionPpqn: 960,
        lastError: { title: "DSP", message: "Buffer underrun" },
      };
      let listFilesMode = "normal";
      let saveShouldFail = false;

      await withPatched(
        scdaw,
        {
          project: { get: () => projectObj },
          getProject: () => projectObj,
          state: { get: () => stateObj },
          getState: () => stateObj,
          midi: {
            software: { keyDown() {}, keyUp() {}, releaseHeldKeys() {} },
          },
          sendCommand: async (c, a) => {
            commands.push([c, a]);
            if (c === "add_track") {
              projectObj.tracks.push({
                id: "t-new",
                name: a.name,
                kind: a.kind,
                notes: [],
                audioClips: [],
              });
              return { ok: true, trackId: "t-new" };
            }
            return { ok: true };
          },
          newProject: async (o) => engineCalls.push(["newProject", o]),
          resetProject: async (o) => engineCalls.push(["resetProject", o]),
          clearError: () => engineCalls.push("clearError"),
          reportError: (e, o) => engineCalls.push(["reportError", o?.title]),
          play: async () => engineCalls.push("play"),
          listConversations: async () => [
            { groupId: "br:main", name: "Main", isDefault: true },
            { groupId: "br:alt", name: "Alt", isDefault: false },
          ],
          listConversationFiles: async () => {
            if (listFilesMode === "empty") return [];
            if (listFilesMode === "error") throw new Error("fs fail");
            return [
              { name: "demo.scdaw.json", format: "json", size: 2048 },
              { name: "beat.mid", format: "midi", size: 512 },
            ];
          },
          loadProjectFromFs: async (o) => {
            if (o.filename === "bad.json") throw new Error("load fail");
            engineCalls.push(["loadProjectFromFs", o]);
          },
          importMidi: async (buf, opts) =>
            engineCalls.push(["importMidi", opts]),
          importProjectFile: async (buf) =>
            engineCalls.push(["importProjectFile", typeof buf]),
          importAudioFile: async (tid, file, opts) =>
            engineCalls.push(["importAudioFile", tid, opts]),
          bounce: async (opts) => {
            opts.onProgress?.(0.5, "Rendering");
            if (saveShouldFail) throw new Error("bounce fail");
            engineCalls.push(["bounce", opts.format]);
          },
          bounceStems: async (opts) =>
            engineCalls.push(["bounceStems", opts.tap]),
          exportMidi: (opts) => engineCalls.push(["exportMidi", opts.filename]),
          saveProject: async (opts) =>
            engineCalls.push(["saveProject", opts.format]),
        },
        async () => {
          const el = new ShadowClawDawWorkbench();
          el.style = { setProperty() {}, removeProperty() {} };
          el.getBoundingClientRect = () => ({ width: 1200, height: 800 });

          // Guard when shadowRoot is null
          el.shadowRoot = null;
          el._renderSkeleton();
          el._attachEventListeners();
          el._updatePanels();
          el._syncProject(projectObj);
          el._syncErrorBanner("err");
          assert.equal(await el.confirmDialog(), false);

          const { shadowRoot } = mountMockComponent(el);
          el.connectedCallback();
          await Promise.resolve();

          // Error banner synced with object and string and null
          el._syncErrorBanner("String error");
          assert.equal(
            shadowRoot.getElementById("scdaw-error-banner").hidden,
            false,
          );
          el._syncErrorBanner(null);
          assert.equal(
            shadowRoot.getElementById("scdaw-error-banner").hidden,
            true,
          );
          shadowRoot.getElementById("scdaw-error-dismiss").click();
          assert.ok(engineCalls.includes("clearError"));

          // Trigger ResizeObserver for both center-stack and root
          const centerStack = shadowRoot.getElementById("center-stack");
          const wbRoot = shadowRoot.querySelector(".scdaw-workbench");
          resizeCb([
            { target: centerStack, contentRect: { width: 800, height: 600 } },
            { target: wbRoot, contentRect: { width: 500, height: 700 } },
          ]);
          assert.equal(el._containerWidth, 500);
          resizeCb([
            { target: wbRoot, contentRect: { width: 1200, height: 800 } },
          ]);

          // Fullscreen toggle & getter
          el.toggleFullscreen(true);
          assert.equal(el.isFullscreen, true);
          el.toggleFullscreen(false);
          assert.equal(el.isFullscreen, false);

          // Full View menu open, keyboard nav, outside click
          const fvTrigger = shadowRoot.getElementById("full-view-menu-btn");
          const fvMenu = shadowRoot.getElementById("full-view-menu");
          fvMenu.querySelector = (s) => shadowRoot.querySelector(s);
          fvMenu.querySelectorAll = (s) => shadowRoot.querySelectorAll(s);
          fvTrigger.click();
          assert.equal(el._fullViewMenuOpen, true);
          fvTrigger.trigger("keydown", { key: "ArrowDown" });
          fvMenu.trigger("keydown", { key: "ArrowDown" });
          fvMenu.trigger("keydown", { key: "ArrowUp" });
          fvMenu.trigger("keydown", { key: "Home" });
          fvMenu.trigger("keydown", { key: "End" });
          fvMenu.trigger("keydown", { key: "Escape" });
          assert.equal(el._fullViewMenuOpen, false);

          fvTrigger.click();
          const switcher = shadowRoot.querySelector(
            ".scdaw-workbench__view-switcher",
          );
          switcher.contains = () => false;
          shadowRoot.trigger("click", { target: createMockElement("div") });
          assert.equal(el._fullViewMenuOpen, false);

          // All view modes & editor modes & dock toggles
          shadowRoot.getElementById("mode-piano-full-btn").click();
          shadowRoot.getElementById("mode-seq-full-btn").click();
          shadowRoot.getElementById("mode-synth-full-btn").click();
          shadowRoot.getElementById("mode-audio-full-btn").click();
          shadowRoot.getElementById("mode-browser-full-btn").click();
          shadowRoot.getElementById("mode-mixer-full-btn").click();
          // Dock toggles ignored outside studio
          shadowRoot.getElementById("toggle-browser-btn").click();
          shadowRoot.getElementById("toggle-mixer-btn").click();

          shadowRoot.getElementById("mode-studio-btn").click();
          shadowRoot.getElementById("toggle-browser-btn").click();
          shadowRoot.getElementById("toggle-mixer-btn").click();
          shadowRoot.getElementById("center-editor-seq-btn").click();
          shadowRoot.getElementById("center-editor-synth-btn").click();
          shadowRoot.getElementById("center-editor-audio-btn").click();
          shadowRoot.getElementById("center-editor-piano-btn").click();
          shadowRoot.getElementById("center-toggle-devices-btn").click();

          // Resize handles
          shadowRoot
            .getElementById("browser-handle")
            .trigger("scdaw-resize", { detail: { value: 260 } });
          shadowRoot
            .getElementById("mixer-handle")
            .trigger("scdaw-resize", { detail: { value: 360 } });
          assert.equal(el._browserWidth, 260);
          assert.equal(el._mixerWidth, 360);

          // Undo button
          shadowRoot.getElementById("undo-btn").click();
          assert.ok(commands.some(([c]) => c === "undo"));

          // confirmDialog: fallback to window.confirm when no nativeDialog
          assert.equal(
            await el.confirmDialog({ title: "T", message: "M" }),
            true,
          );

          // Now attach a mock native dialog to confirm-dialog and test confirm & cancel + new/reset buttons
          const confirmWrapper = shadowRoot.getElementById("confirm-dialog");
          const nativeConfirm = createMockElement("dialog");
          confirmWrapper.dialog = nativeConfirm;

          const tick = () => new Promise((r) => setTimeout(r, 0));

          shadowRoot.getElementById("new-btn").click();
          shadowRoot.getElementById("confirm-dialog-confirm").click();
          await tick();
          assert.ok(engineCalls.some(([c]) => c === "newProject"));

          shadowRoot.getElementById("reset-btn").click();
          shadowRoot.getElementById("confirm-dialog-cancel").click();
          await tick();

          // Non-destructive confirmDialog
          const pNonDest = el.confirmDialog({ isDestructive: false });
          nativeConfirm.returnValue = "confirm";
          nativeConfirm.trigger("close");
          assert.equal(await pNonDest, true);

          // Import modal: open, list files, select/dblclick/keydown, refresh, conv change, empty, error, from disk, fileInput
          shadowRoot.getElementById("import-btn").click();
          await tick();
          const fileList = shadowRoot.getElementById("import-file-list");
          const fileItems = fileList.querySelectorAll(".scdaw-file-item");
          assert.equal(fileItems.length, 2);
          fileItems[0].click();
          fileItems[0].trigger("keydown", { key: " " });
          fileItems[0].trigger("keydown", { key: "ArrowDown" });
          fileItems[1].trigger("keydown", { key: "ArrowUp" });
          fileItems[0].trigger("keydown", { key: "Enter" });
          await tick();
          fileItems[0].trigger("dblclick");
          await tick();
          shadowRoot.getElementById("import-modal-submit").click();
          await tick();

          // Error in loadProjectFromFs
          el._selectedImportFile = "bad.json";
          shadowRoot.getElementById("import-modal-submit").click();
          await tick();

          // Empty and error states in listConversationFiles
          listFilesMode = "empty";
          shadowRoot.getElementById("import-refresh-btn").click();
          await tick();
          listFilesMode = "error";
          shadowRoot.getElementById("import-conversation-select").value =
            "br:alt";
          shadowRoot
            .getElementById("import-conversation-select")
            .trigger("change");
          await tick();
          listFilesMode = "normal";

          shadowRoot.getElementById("import-from-disk-btn").click();
          shadowRoot.getElementById("import-modal-close").click();
          shadowRoot.getElementById("import-modal-cancel").click();

          // Hidden fileInput change (midi, json, error)
          const fileInput = shadowRoot.getElementById("import-file-input");
          fileInput.files = [
            { name: "track.mid", arrayBuffer: async () => new ArrayBuffer(4) },
          ];
          fileInput.trigger("change");
          await tick();
          fileInput.files = [
            {
              name: "proj.scdaw.json",
              arrayBuffer: async () => new ArrayBuffer(4),
            },
          ];
          fileInput.trigger("change");
          await tick();
          fileInput.files = [
            {
              name: "bad.json",
              arrayBuffer: async () => {
                throw new Error("read fail");
              },
            },
          ];
          fileInput.trigger("change");
          await tick();

          // Export modal: open, format changes (wav, mp3, stems, midi, dawproject, json), submit all formats + error
          shadowRoot.getElementById("export-btn").click();
          await tick();
          shadowRoot.getElementById("bounce-btn").click();
          await tick();
          const fmtSelect = shadowRoot.getElementById("export-format-select");
          for (const fmt of [
            "wav",
            "mp3",
            "stems",
            "midi",
            "dawproject",
            "json",
          ]) {
            fmtSelect.value = fmt;
            fmtSelect.trigger("change");
            shadowRoot.getElementById("export-modal-submit").click();
            await tick();
          }
          // Export error branch
          saveShouldFail = true;
          fmtSelect.value = "wav";
          shadowRoot.getElementById("export-modal-submit").click();
          await tick();
          saveShouldFail = false;

          // Press a URL modal + copy + close
          shadowRoot.getElementById("export-modal-press-url").click();
          await tick();
          shadowRoot.getElementById("press-url-copy").click();
          await tick();
          shadowRoot.getElementById("press-url-modal-close").click();
          shadowRoot.getElementById("press-url-modal-done").click();
          const pressModal = shadowRoot.getElementById("press-url-modal");
          pressModal.trigger("click", { target: pressModal });
          shadowRoot.getElementById("export-modal-close").click();
          shadowRoot.getElementById("export-modal-cancel").click();

          // LaunchQueue consumer
          assert.ok(typeof launchConsumer === "function");
          await launchConsumer({ files: [] });
          await launchConsumer({
            files: [
              {
                getFile: async () => ({
                  name: "a.mid",
                  arrayBuffer: async () => new ArrayBuffer(2),
                }),
              },
              {
                getFile: async () => ({
                  name: "b.scdaw.json",
                  arrayBuffer: async () => new ArrayBuffer(2),
                }),
              },
            ],
          });

          // Context-sensitive drag & drop on workbench host
          const trackNode = createMockElement("div", { "data-track": "t1" });
          el.dispatchEvent({
            type: "dragover",
            preventDefault() {},
            dataTransfer: {},
            composedPath: () => [trackNode],
          });
          el.dispatchEvent({
            type: "dragleave",
            composedPath: () => [trackNode],
          });

          const dropCases = [
            {
              path: [],
              file: {
                name: "s.mid",
                arrayBuffer: async () => new ArrayBuffer(2),
              },
            },
            {
              path: [],
              file: {
                name: "s.scdaw.json",
                arrayBuffer: async () => new ArrayBuffer(2),
              },
            },
            {
              path: [trackNode],
              file: {
                name: "t.mid",
                arrayBuffer: async () => new ArrayBuffer(2),
              },
            },
            {
              path: [trackNode],
              file: {
                name: "v.wav",
                arrayBuffer: async () => new ArrayBuffer(2),
              },
            },
            {
              path: [],
              file: {
                name: "newvox.wav",
                arrayBuffer: async () => new ArrayBuffer(2),
              },
            },
            { path: [trackNode], plugin: { kind: "audio_fx", id: "reverb" } },
            { path: [trackNode], plugin: { kind: "preset", id: "lead" } },
            {
              path: [trackNode],
              plugin: { kind: "instrument", type: "synth" },
            },
          ];
          for (const dc of dropCases) {
            await el.dispatchEvent({
              type: "drop",
              preventDefault() {},
              composedPath: () => dc.path,
              dataTransfer: {
                files: dc.file ? [dc.file] : [],
                getData: (t) =>
                  t === "application/x-scdaw-plugin" && dc.plugin
                    ? JSON.stringify(dc.plugin)
                    : "",
              },
            });
          }

          // openFileFromUrl (confirm & cancel)
          confirmWrapper.dialog = null; // uses window.confirm() => true
          await el.openFileFromUrl({
            content: JSON.stringify({ name: "Shared Beat" }),
            url: "https://example.com/daw?autoplay=true",
          });
          assert.ok(engineCalls.includes("play"));
          delete globalThis.__scdawHandledUrlSong;
          delete globalThis.__scdawPendingUrlSong;
          delete globalThis.__scdawHandledAutoplay;

          el.render();
          el.disconnectedCallback();
        },
      );
    },
  );
});
