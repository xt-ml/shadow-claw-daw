import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { resolveWorkbenchPanels } from "./resolve-workbench-panels.js";
import { resolveWorkbenchResponsiveLayout } from "./resolve-workbench-responsive-layout.js";
import { resolveDropAction } from "./resolve-drop-action.js";
import { resolveWorkbenchFullscreenState } from "./resolve-workbench-fullscreen-state.js";
import { setupWorkbenchFullscreen } from "./setup-workbench-fullscreen.js";
import {
  clampSize,
  computeKeyboardResize,
  getResizeHandleAriaAttributes as getAriaAttributes,
} from "shadow-claw/components/shadow-claw-resize-handle";

test("shadow-claw-daw-workbench: resolveWorkbenchFullscreenState accurately determines ARIA attributes and button state", () => {
  // Not fullscreen
  const off = resolveWorkbenchFullscreenState(false);
  assert.equal(off.isFullscreen, false);
  assert.equal(off.ariaPressed, "false");
  assert.equal(off.ariaLabel, "Enter full screen mode");
  assert.equal(off.btnText, "Full Screen");
  assert.equal(off.btnIcon, "⛶");
  assert.equal(off.btnClass.includes("btn-primary"), false);
  assert.equal(off.hostClass, "");

  // Fullscreen active
  const on = resolveWorkbenchFullscreenState(true);
  assert.equal(on.isFullscreen, true);
  assert.equal(on.ariaPressed, "true");
  assert.equal(on.ariaLabel, "Exit full screen mode");
  assert.equal(on.btnText, "Exit Full Screen");
  assert.equal(on.btnIcon, "✕");
  assert.equal(on.btnClass.includes("btn-primary"), true);
  assert.equal(on.hostClass, "scdaw-workbench--fullscreen");
});

test("shadow-claw-daw-workbench: setupWorkbenchFullscreen manages toggle, Escape key, fullscreenchange, and ARIA updates", () => {
  const workbenchClassList = new Set();
  const pageClassList = new Set();
  const btnAttrs = {};
  const btnClassList = new Set();
  let iconText = "";
  let labelText = "";

  const workbenchEl = {
    classList: {
      add: (c) => workbenchClassList.add(c),
      remove: (c) => workbenchClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (workbenchClassList.has(c)) workbenchClassList.delete(c);
          else workbenchClassList.add(c);
        } else if (force) workbenchClassList.add(c);
        else workbenchClassList.delete(c);
        return workbenchClassList.has(c);
      },
      contains: (c) => workbenchClassList.has(c),
    },
    requestFullscreen: async () => {},
  };

  const pageEl = {
    classList: {
      add: (c) => pageClassList.add(c),
      remove: (c) => pageClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (pageClassList.has(c)) pageClassList.delete(c);
          else pageClassList.add(c);
        } else if (force) pageClassList.add(c);
        else pageClassList.delete(c);
        return pageClassList.has(c);
      },
      contains: (c) => pageClassList.has(c),
    },
    requestFullscreen: async () => {},
  };

  const iconEl = {
    set textContent(v) {
      iconText = v;
    },
    get textContent() {
      return iconText;
    },
  };
  const labelEl = {
    set textContent(v) {
      labelText = v;
    },
    get textContent() {
      return labelText;
    },
  };

  const fullscreenBtn = {
    setAttribute: (k, v) => {
      btnAttrs[k] = String(v);
    },
    getAttribute: (k) => btnAttrs[k],
    title: "",
    classList: {
      add: (c) => btnClassList.add(c),
      remove: (c) => btnClassList.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (btnClassList.has(c)) btnClassList.delete(c);
          else btnClassList.add(c);
        } else if (force) btnClassList.add(c);
        else btnClassList.delete(c);
        return btnClassList.has(c);
      },
      contains: (c) => btnClassList.has(c),
    },
    querySelector: (sel) => {
      if (sel.includes("icon")) return iconEl;
      if (sel.includes("label")) return labelEl;
      return null;
    },
  };

  const windowListeners = {};
  const docListeners = {};
  const mockWindow = {
    addEventListener: (t, fn) => {
      windowListeners[t] = fn;
    },
    removeEventListener: (t, fn) => {
      if (windowListeners[t] === fn) delete windowListeners[t];
    },
  };
  const mockDoc = {
    fullscreenElement: null,
    addEventListener: (t, fn) => {
      docListeners[t] = fn;
    },
    removeEventListener: (t, fn) => {
      if (docListeners[t] === fn) delete docListeners[t];
    },
    exitFullscreen: async () => {},
  };

  let currentState = false;
  const controller = setupWorkbenchFullscreen({
    workbenchEl,
    fullscreenBtn,
    pageEl,
    windowObj: mockWindow,
    documentObj: mockDoc,
    onStateChange: (active) => {
      currentState = active;
    },
  });

  assert.equal(currentState, false);
  assert.equal(btnAttrs["aria-pressed"], "false");
  assert.equal(btnAttrs["aria-label"], "Enter full screen mode");

  // 1. Toggle ON
  controller.toggle();
  assert.equal(currentState, true);
  assert.equal(workbenchClassList.has("scdaw-workbench--fullscreen"), true);
  assert.equal(pageClassList.has("scdaw-workbench-page--fullscreen"), true);
  assert.equal(btnAttrs["aria-pressed"], "true");
  assert.equal(btnAttrs["aria-label"], "Exit full screen mode");
  assert.equal(iconText, "✕");
  assert.equal(labelText, "Exit Full Screen");

  // 2. Escape key triggers exit
  windowListeners.keydown({ key: "Escape", preventDefault: () => {} });
  assert.equal(currentState, false);
  assert.equal(workbenchClassList.has("scdaw-workbench--fullscreen"), false);
  assert.equal(pageClassList.has("scdaw-workbench-page--fullscreen"), false);
  assert.equal(btnAttrs["aria-pressed"], "false");
  assert.equal(iconText, "⛶");
  assert.equal(labelText, "Full Screen");

  // 3. Document native fullscreenchange activates fullscreen
  mockDoc.fullscreenElement = pageEl;
  docListeners.fullscreenchange();
  assert.equal(currentState, true);
  assert.equal(btnAttrs["aria-pressed"], "true");

  // Document native fullscreenchange deactivated
  mockDoc.fullscreenElement = null;
  docListeners.fullscreenchange();
  assert.equal(currentState, false);
  assert.equal(btnAttrs["aria-pressed"], "false");

  controller.dispose();
  assert.equal(Object.keys(windowListeners).length, 0);
  assert.equal(Object.keys(docListeners).length, 0);
});

test("shadow-claw-daw-workbench: resolves grid docking columns according to panel visibility", () => {
  const allOpen = resolveWorkbenchPanels(true, true, "piano-roll");
  assert.equal(allOpen.gridColumns, "240px 1fr 280px");
  assert.equal(allOpen.editorMode, "piano-roll");

  const noBrowser = resolveWorkbenchPanels(false, true, "step-sequencer");
  assert.equal(noBrowser.gridColumns, "1fr 280px");
  assert.equal(noBrowser.editorMode, "step-sequencer");

  const noMixer = resolveWorkbenchPanels(true, false, "piano-roll");
  assert.equal(noMixer.gridColumns, "240px 1fr");

  const centerOnly = resolveWorkbenchPanels(false, false, "piano-roll");
  assert.equal(centerOnly.gridColumns, "1fr");
});

test("shadow-claw-daw-resize-handle & responsive workbench: handles mobile-first container query adaptations", () => {
  // Mobile layout (< 640px)
  const mobileLayout = resolveWorkbenchResponsiveLayout({
    containerWidth: 400,
    viewMode: "studio",
    showBrowser: true,
    showMixer: true,
  });
  assert.equal(mobileLayout.isMobile, true);
  assert.equal(mobileLayout.gridTemplateColumns, "1fr");

  // Piano roll full width focus mode
  const pianoFull = resolveWorkbenchResponsiveLayout({
    containerWidth: 1200,
    viewMode: "piano-roll-full",
  });
  assert.equal(pianoFull.isFullWidth, true);
  assert.equal(pianoFull.activeFocus, "piano-roll");
  assert.equal(pianoFull.gridTemplateColumns, "1fr");

  // Clamp resize values
  assert.equal(clampSize(100, 150, 400), 150);
  assert.equal(clampSize(500, 150, 400), 400);

  // Keyboard navigation
  assert.equal(computeKeyboardResize("ArrowRight", false, 240, 150, 400), 250);
  assert.equal(computeKeyboardResize("ArrowLeft", true, 240, 150, 400), 190);

  // WCAG separator ARIA attributes
  const aria = getAriaAttributes("vertical", 240, 150, 400, "Resize Browser");
  assert.equal(aria.role, "separator");
  assert.equal(aria["aria-orientation"], "vertical");
  assert.equal(aria["aria-valuenow"], "240");
});

test("scdaw-styles & shadow-claw-daw-workbench: toolbar buttons enforce uniform height and line-height across icons and text", async () => {
  assert.match(SHARED_STYLES, /line-height:\s*1/);

  const workbenchContent = await fs.readFile(
    new URL("./shadow-claw-daw-workbench.js", import.meta.url),
    "utf-8",
  );
  assert.match(workbenchContent, /\.scdaw-workbench__toolbar \.btn/);
  assert.match(workbenchContent, /height:\s*30px/);
  assert.match(workbenchContent, /min-height:\s*30px/);
});

test("shadow-claw-daw-workbench: replaces native confirm() with accessible <shadow-claw-dialog> modal and scroll containment", async () => {
  const workbenchContent = await fs.readFile(
    new URL("./shadow-claw-daw-workbench.js", import.meta.url),
    "utf-8",
  );

  // Uses <shadow-claw-dialog> instead of native confirm()
  assert.match(workbenchContent, /<shadow-claw-dialog/);
  assert.doesNotMatch(
    workbenchContent,
    /["']new-btn["'][^}]+if\s*\(\s*confirm\s*\(/,
    "new-btn should not call native confirm() directly",
  );
  assert.doesNotMatch(
    workbenchContent,
    /["']reset-btn["'][^}]+if\s*\(\s*confirm\s*\(/,
    "reset-btn should not call native confirm() directly",
  );
  assert.match(workbenchContent, /confirmDialog\s*\(/);

  // Modern scroll containment & backdrop styles
  assert.match(
    workbenchContent,
    /dialog:modal\s*\{[^}]*overscroll-behavior:\s*contain/,
  );
  assert.match(
    workbenchContent,
    /dialog::backdrop\s*\{[^}]*overscroll-behavior:\s*contain/,
  );
  assert.match(
    workbenchContent,
    /dialog::backdrop\s*\{[^}]*overflow:\s*hidden/,
  );

  // Safe action autofocus
  assert.match(workbenchContent, /<button[^>]+value="cancel"[^>]+autofocus/);

  // Imports standalone shadow-claw-dialog component from /lib/
  assert.match(
    workbenchContent,
    /import\s+["']shadow-claw\/components\/shadow-claw-dialog["']/,
  );
});

test("shadow-claw-daw-workbench: Save/Export and Open/Import dialogs adhere to WCAG and ARIA best practices", async () => {
  const workbenchContent = await fs.readFile(
    new URL("./shadow-claw-daw-workbench.js", import.meta.url),
    "utf-8",
  );

  // Toolbar action buttons exist with accessible titles
  assert.match(
    workbenchContent,
    /id=["']import-btn["'][^>]+title=["'][^"']+["']/,
  );
  assert.match(
    workbenchContent,
    /id=["']export-btn["'][^>]+title=["'][^"']+["']/,
  );

  // Hidden file input has appropriate accept types and aria-hidden
  assert.match(
    workbenchContent,
    /<input[^>]+type=["']file["'][^>]+id=["']import-file-input["'][^>]+accept=["'][^"']*scdaw\.json[^"']*["']/,
  );

  // Export modal dialog exists with accessible form controls and labels
  assert.match(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']export-modal["']/,
  );
  assert.match(workbenchContent, /<label[^>]+for=["']export-format-select["']/);
  assert.match(workbenchContent, /<select[^>]+id=["']export-format-select["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-bitdepth["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-loops["']/);
  assert.match(workbenchContent, /<label[^>]+for=["']export-tap-select["']/);

  // Export and Import dialogs must not use hardcoded slate-blue colors (#1e293b, #0f172a, #334155)
  assert.doesNotMatch(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']export-modal["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-modal must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /<shadow-claw-dialog[^>]+id=["']import-modal["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "import-modal must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /id=["']export-conversation-select["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-conversation-select must not have inline hardcoded blue colors",
  );
  assert.doesNotMatch(
    workbenchContent,
    /id=["']export-filename-input["'][^>]*#[103][ef3][214][971][325][b5a]/i,
    "export-filename-input must not have inline hardcoded blue colors",
  );

  // bounce-btn should configure export modal for WAV mixdown and populate conversations
  assert.match(
    workbenchContent,
    /getElementById\(["']bounce-btn["']\)[\s\S]*?openExportModal\(\s*["']wav["']\s*\)/i,
    "bounce-btn must call openExportModal with 'wav' before opening modal",
  );

  // Drag-and-drop import listeners are attached to the element
  assert.match(workbenchContent, /addEventListener\s*\(\s*["']dragover["']/);
  assert.match(workbenchContent, /addEventListener\s*\(\s*["']drop["']/);
});

test("shadow-claw-daw-workbench: resolveDropAction determines context-sensitive action based on target and dragged payload", () => {
  // 1. Dropping session file anywhere on workbench
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: null,
      file: { name: "summer.dawproject" },
    }),
    { action: "import_session", format: "dawproject" },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: null,
      file: { name: "groove.shadow-claw-daw.json" },
    }),
    { action: "import_session", format: "scdaw-json" },
  );

  // 2. Dropping MIDI file onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_bass",
      file: { name: "bassline.mid" },
    }),
    { action: "import_track_midi", trackId: "trk_bass", format: "midi" },
  );

  // 3. Dropping audio WAV file onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_drums",
      file: { name: "kick.wav" },
    }),
    { action: "import_track_audio", trackId: "trk_drums", format: "wav" },
  );

  // 4. Dragging plugin from browser onto a specific track
  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_lead",
      plugin: { kind: "audio_fx", type: "delay", feedback: 0.4 },
    }),
    {
      action: "add_fx",
      trackId: "trk_lead",
      fx: { kind: "audio_fx", type: "delay", feedback: 0.4 },
    },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_lead",
      plugin: { kind: "preset", id: "acid-squelch" },
    }),
    { action: "apply_preset", trackId: "trk_lead", preset: "acid-squelch" },
  );

  assert.deepEqual(
    resolveDropAction({
      targetTrackId: "trk_drums",
      plugin: { kind: "instrument", type: "drums" },
    }),
    { action: "load_instrument", trackId: "trk_drums", instrument: "drums" },
  );
});

test("scdaw redesign: enforces Mobile-First, Responsive Design, Graceful Degradation, BEM, and ARIA compliance", async () => {
  const workbenchContent = await fs.readFile(
    new URL("./shadow-claw-daw-workbench.js", import.meta.url),
    "utf-8",
  );
  const transportContent = await fs.readFile(
    new URL(
      "../shadow-claw-daw-transport/shadow-claw-daw-transport.js",
      import.meta.url,
    ),
    "utf-8",
  );
  const statusbarContent = await fs.readFile(
    new URL(
      "../shadow-claw-daw-status-bar/shadow-claw-daw-status-bar.js",
      import.meta.url,
    ),
    "utf-8",
  );
  const stylesContent = await fs.readFile(
    new URL("../shadow-claw-daw-styles/shared-styles.js", import.meta.url),
    "utf-8",
  );

  // 1. Mobile First Architecture
  // Workbench base styles must be mobile-first without desktop-first max-width container queries
  assert.doesNotMatch(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*max-width:\s*680px\s*\)/,
    "Workbench styles should be mobile-first, not desktop-first with max-width container queries",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)/,
    "Workbench should progressively enhance via min-width container queries",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*1024px\s*\)/,
    "Workbench should progressively enhance desktop multi-pane grid via min-width container query",
  );

  // Transport base styles must be mobile-first
  assert.match(
    transportContent,
    /@container shadow-claw-daw-transport\s*\(\s*min-width:\s*640px\s*\)/,
    "Transport bar should progressively enhance via min-width container query",
  );

  // 2. Responsive Design (No horizontal overflow & fluid sizing)
  assert.match(
    workbenchContent,
    /grid-template-columns:\s*repeat\(4,\s*1fr\)/,
    "Project buttons must use responsive 4-column grid on mobile to prevent overflow",
  );
  assert.match(
    workbenchContent,
    /grid-template-columns:\s*repeat\([23],\s*1fr\)/,
    "Actions must use responsive grid on mobile",
  );
  assert.match(
    workbenchContent,
    /scdaw-workbench__btn--fullscreen|fullscreen-btn/,
    "Workbench toolbar must include a fullscreen toggle button",
  );
  assert.match(
    workbenchContent,
    /\.scdaw-workbench--fullscreen|:host\(\.scdaw-workbench--fullscreen\)/,
    "Workbench styles must declare full screen fixed overlay styles",
  );
  assert.match(
    workbenchContent,
    /overflow-x:\s*hidden/,
    "Workbench root must constrain horizontal overflow",
  );
  assert.match(
    transportContent,
    /overflow-x:\s*hidden/,
    "Transport bar must constrain horizontal overflow",
  );

  // 3. Degrades Gracefully (Fallback media queries)
  assert.match(
    workbenchContent,
    /@media\s*\(\s*min-width:\s*640px\s*\)/,
    "Workbench should provide fallback media queries for graceful degradation",
  );
  assert.match(
    transportContent,
    /@media\s*\(\s*min-width:\s*640px\s*\)/,
    "Transport should provide fallback media queries for graceful degradation",
  );

  // 4. Strict BEM Naming Conventions
  // Workbench BEM classes
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__header/);
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__title-bar/);
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__toolbar/);
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--project/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--views/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-toggles/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__view-switcher/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__toolbar-group--actions/,
  );
  assert.match(workbenchContent, /class=["'][^"']*scdaw-workbench__dock-grid/);
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__center-stack/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-panel--browser/,
  );
  assert.match(
    workbenchContent,
    /class=["'][^"']*scdaw-workbench__dock-panel--mixer/,
  );

  // Transport BEM classes
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__group--playback/,
  );
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__btn--rec/);
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__btn--metro/);
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__group--tempo/,
  );
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__pos/);
  assert.match(transportContent, /class=["'][^"']*scdaw-transport__item--bpm/);
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__item--swing/,
  );
  assert.match(
    transportContent,
    /class=["'][^"']*scdaw-transport__item--panic/,
  );

  // Statusbar BEM classes
  assert.match(statusbarContent, /class=["'][^"']*scdaw-statusbar__group/);
  assert.match(
    statusbarContent,
    /class=["'][^"']*scdaw-statusbar__stat--audio/,
  );
  assert.match(
    statusbarContent,
    /class=["'][^"']*scdaw-statusbar__stat--project/,
  );

  // 5. Accessible (ARIA Compliant)
  // Landmarks
  assert.match(workbenchContent, /role=["']banner["']/);
  assert.match(workbenchContent, /role=["']toolbar["']/);
  assert.match(workbenchContent, /role=["']menu["']/);
  assert.match(workbenchContent, /role=["']menuitemradio["']/);
  assert.match(workbenchContent, /role=["']main["']/);
  assert.match(workbenchContent, /role=["']region["']/);
  assert.match(workbenchContent, /role=["']contentinfo["']/);
  assert.match(transportContent, /role=["']status["']/);
  assert.match(statusbarContent, /role=["']status["']/);

  // Controls & States
  assert.match(workbenchContent, /aria-controls=["']browser-container["']/);
  assert.match(workbenchContent, /aria-controls=["']mixer-container["']/);
  assert.match(workbenchContent, /aria-pressed=/);
  assert.match(workbenchContent, /aria-selected=/);
  assert.match(transportContent, /aria-label=["']Audio Transport Controls["']/);
  assert.match(
    transportContent,
    /aria-label=["']Tempo in beats per minute["']/,
  );
  assert.match(transportContent, /aria-label=["']Groove swing percentage["']/);

  // Focus visible styles
  assert.match(stylesContent, /:focus-visible/);
  assert.match(stylesContent, /outline-offset:\s*2px/);
  assert.match(
    stylesContent,
    /\.hidden,\s*\[hidden\]\s*\{\s*display:\s*none\s*!important/,
  );
});

test("shadow-claw-daw-engine & components: selectTrack synchronizes selectedTrackId across Timeline, Editor, Device Rack, and Mixer", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const p = scdaw.getProject();
  assert.ok(p.tracks.length >= 2);
  assert.ok(scdaw.selectedTrackId, "scdaw must expose selectedTrackId signal");
  assert.equal(
    typeof scdaw.selectTrack,
    "function",
    "scdaw must expose selectTrack(trackId)",
  );

  const firstTrackId = p.tracks[0].id;
  const secondTrackId = p.tracks[1].id;

  scdaw.selectTrack(firstTrackId);
  assert.equal(scdaw.selectedTrackId.get(), firstTrackId);
  assert.equal(scdaw.getState().selectedTrackId, firstTrackId);

  scdaw.selectTrack(secondTrackId);
  assert.equal(scdaw.selectedTrackId.get(), secondTrackId);
  assert.equal(scdaw.getState().selectedTrackId, secondTrackId);

  // Ignoring non-existent track ID preserves current selection
  scdaw.selectTrack("non_existent_track_999");
  assert.equal(scdaw.selectedTrackId.get(), secondTrackId);
});

test("scdaw ground-up responsive toolbar & container queries: flattened sibling toolbar groups, zero view-switcher scrollbar/overlap, @supports-isolated @media fallbacks, and full custom element container query + ARIA compliance", async () => {
  const [
    workbenchContent,
    transportContent,
    timelineContent,
    editorContent,
    browserContent,
    devicesContent,
    statusbarContent,
    sequencerContent,
    mixerContent,
    knobContent,
    stylesContent,
  ] = await Promise.all([
    fs.readFile(
      new URL("./shadow-claw-daw-workbench.js", import.meta.url),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-transport/shadow-claw-daw-transport.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-timeline/shadow-claw-daw-timeline.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-editor/shadow-claw-daw-editor.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-browser/shadow-claw-daw-browser.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-devices/shadow-claw-daw-devices.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-status-bar/shadow-claw-daw-status-bar.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL("../shadow-claw-daw-sequencer.js", import.meta.url),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-mixer/shadow-claw-daw-mixer.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL(
        "../shadow-claw-daw-knob/shadow-claw-daw-knob.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL("../shadow-claw-daw-styles/shared-styles.js", import.meta.url),
      "utf-8",
    ),
  ]);

  // 1. Shared styles (.btn and .badge) enforce intrinsic non-shrinking single-line pills/buttons
  assert.match(
    stylesContent,
    /\.btn\s*\{[^}]*white-space:\s*nowrap/s,
    ".btn must enforce white-space: nowrap",
  );
  assert.match(
    stylesContent,
    /\.btn\s*\{[^}]*flex-shrink:\s*0/s,
    ".btn must enforce flex-shrink: 0 so buttons never crush or spill out of flex groups",
  );
  assert.match(
    stylesContent,
    /\.badge\s*\{[^}]*white-space:\s*nowrap/s,
    ".badge must enforce white-space: nowrap so badges like 'Synth Preset' or '1 Bar (4/4)' never wrap mid-pill",
  );
  assert.match(
    stylesContent,
    /\.badge\s*\{[^}]*flex-shrink:\s*0/s,
    ".badge must enforce flex-shrink: 0",
  );

  // 2. Workbench toolbar groups must be flattened sibling children of .scdaw-workbench__toolbar
  //    and .scdaw-workbench__view-switcher must NOT use overflow-x: auto (no scrollbar over Bounce WAV)
  assert.doesNotMatch(
    workbenchContent,
    /\.scdaw-workbench__view-switcher\s*\{[^}]*overflow-x:\s*auto/s,
    ".scdaw-workbench__view-switcher must not use overflow-x: auto which spawns a scrollbar over adjacent buttons",
  );
  assert.match(
    workbenchContent,
    /scdaw-workbench__toolbar-group--docks/,
    "Dock toggles should be a dedicated toolbar group (--docks) sibling so Browser/Studio/Mixer flow directly next to Reset",
  );
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?\.scdaw-workbench__toolbar-group\s*\{[^}]*flex:\s*0\s+0\s+auto/,
    "At >= 640px, .scdaw-workbench__toolbar-group must use flex: 0 0 auto so groups never shrink below content width or overlap Bounce WAV",
  );

  // 3. @media fallbacks must be isolated inside @supports not (container-type: inline-size)
  //    so desktop viewports never override narrow docked container queries
  for (const [name, content] of [
    ["shadow-claw-daw-workbench.js", workbenchContent],
    ["shadow-claw-daw-transport.js", transportContent],
    ["shadow-claw-daw-editor.js", editorContent],
    ["shadow-claw-daw-timeline.js", timelineContent],
    ["shadow-claw-daw-status-bar.js", statusbarContent],
  ]) {
    assert.match(
      content,
      /@supports\s+not\s*\(\s*container-type:\s*inline-size\s*\)/,
      `${name} must isolate @media fallbacks inside @supports not (container-type: inline-size)`,
    );
  }

  // 4. All layout custom elements must declare container-type: inline-size on :host
  //    and strictly use mobile-first min-width @container queries (never desktop-first max-width)
  for (const [name, content] of [
    ["shadow-claw-daw-workbench.js", workbenchContent],
    ["shadow-claw-daw-transport.js", transportContent],
    ["shadow-claw-daw-timeline.js", timelineContent],
    ["shadow-claw-daw-editor.js", editorContent],
    ["shadow-claw-daw-browser.js", browserContent],
    ["shadow-claw-daw-devices.js", devicesContent],
    ["shadow-claw-daw-status-bar.js", statusbarContent],
    ["shadow-claw-daw-sequencer.js", sequencerContent],
    ["shadow-claw-daw-mixer.js", mixerContent],
  ]) {
    assert.match(
      content,
      /container-type:\s*inline-size/,
      `${name} must establish container-type: inline-size`,
    );
    assert.doesNotMatch(
      content,
      /@container[^{]*\(\s*max-width:/,
      `${name} must be strictly Mobile-First (min-width @container queries, never max-width)`,
    );
  }

  // 5. Transport bar at >= 640px must allow wrapping and maintain gap so 001:1:1 and BPM never collide
  assert.match(
    transportContent,
    /@container shadow-claw-daw-transport\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?flex-wrap:\s*wrap/,
    "shadow-claw-daw-transport must allow flex-wrap: wrap in its >= 640px container rule so playback and tempo groups never collide or clip Panic",
  );

  // 6. Timeline uses @container shadow-claw-daw-timeline instead of bare @media for track header width
  assert.match(
    timelineContent,
    /@container shadow-claw-daw-timeline\s*\(\s*min-width:\s*520px\s*\)/,
    "shadow-claw-daw-timeline must use @container shadow-claw-daw-timeline to expand --track-header-w only when the timeline container itself is wide",
  );

  // 6b. Timeline establishes balanced gutter spacing (using a custom property for width) and accessible clip resize handles
  assert.match(
    timelineContent,
    /--timeline-gutter-width:\s*(?:1[2-9]|2[0-9])px/,
    "shadow-claw-daw-timeline must declare --timeline-gutter-width CSS custom property for balanced gutters",
  );
  assert.match(
    timelineContent,
    /--timeline-gutter-l:\s*var\(--timeline-gutter-width\)/,
    "shadow-claw-daw-timeline must declare left gutter custom property referencing --timeline-gutter-width",
  );
  assert.match(
    timelineContent,
    /--timeline-gutter-r:\s*var\(--timeline-gutter-width\)/,
    "shadow-claw-daw-timeline must declare right gutter custom property referencing --timeline-gutter-width",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__ruler[^{]*\{[^}]*margin-left:\s*calc\([^}]*--timeline-gutter-l/,
    "shadow-claw-daw-timeline ruler must offset left margin using --timeline-gutter-l to balance with lanes",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__lane[^{]*\{[^}]*margin-left:\s*var\(--timeline-gutter-l/,
    "shadow-claw-daw-timeline lane must apply left margin using --timeline-gutter-l to surround tracks with balanced gutters",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__lane[^{]*\{[^}]*margin-right:\s*var\(--timeline-gutter-r/,
    "shadow-claw-daw-timeline lane must apply right margin using --timeline-gutter-r to surround tracks with balanced gutters",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__track-header[^{]*\{[^}]*left:\s*0/,
    "shadow-claw-daw-timeline track header must be docked flush to the left boundary without empty gaps",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__clip-handle\s*\{[^}]*width:\s*(?:1[2-9]|2[0-9])px/,
    "shadow-claw-daw-timeline clip handles must provide at least 12px hit area for reliable dragging and edge resizing",
  );

  // 6c. Timeline establishes interactive snap mode control (Beat / Bar / Off)
  assert.match(
    timelineContent,
    /timeline-snap-btn|scdaw-timeline__snap-btn/,
    "shadow-claw-daw-timeline must provide a snap mode control in the toolbar",
  );

  // 6d. Track header includes mobile-first, touch-friendly track reorder controls (grab handle and nudge buttons)
  assert.match(
    timelineContent,
    /scdaw-timeline__reorder-handle|scdaw-timeline__track-reorder/,
    "shadow-claw-daw-timeline track header must include track reorder grab handle",
  );
  assert.match(
    timelineContent,
    /scdaw-timeline__nudge-btn--up/,
    "shadow-claw-daw-timeline track header must include touch-friendly Move Up nudge button",
  );
  assert.match(
    timelineContent,
    /scdaw-timeline__nudge-btn--down/,
    "shadow-claw-daw-timeline track header must include touch-friendly Move Down nudge button",
  );
  assert.match(
    timelineContent,
    /\.scdaw-timeline__reorder-handle\s*\{[^}]*touch-action:\s*none/,
    "shadow-claw-daw-timeline reorder handle must specify touch-action: none for touch dragging",
  );

  // 7. Knob implements WCAG role="slider", keyboard navigation, touch-action: none, and BEM classes
  assert.match(knobContent, /role=["']slider["']/);
  assert.match(knobContent, /:host\s*\{[^}]*touch-action:\s*none/);
  assert.match(knobContent, /:host\s*\{[^}]*-webkit-user-select:\s*none/);
  assert.match(knobContent, /shadow-claw-daw-knob/);

  // 8. Device rack specifies overscroll-behavior-x: contain and touch containment to prevent mobile jumping
  assert.match(
    devicesContent,
    /overscroll-behavior-x:\s*contain/,
    "shadow-claw-daw-devices must specify overscroll-behavior-x: contain to prevent parent scroll jumping on touch gestures",
  );
});

test("shadow-claw-daw-workbench: New Project button (#new-btn) creates a completely blank project while Reset (#reset-btn) restores starter template", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawWorkbench } =
    await import("./shadow-claw-daw-workbench.js");

  await scdaw.resetProject({ template: "basic-beat" });
  assert.ok(
    scdaw.getProject().tracks.length > 0,
    "Precondition: starter project has tracks",
  );

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    removeAttribute() {},
  });

  const wb = new ShadowClawDawWorkbench();
  const dialogCalls = [];
  wb.confirmDialog = async (opts) => {
    dialogCalls.push(opts);
    return true;
  };
  wb.shadowRoot = {
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  };
  wb._attachEventListeners();

  // Clicking New Project (#new-btn) must create a completely blank project (0 tracks)
  const newClick = listeners.get("new-btn")?.click;
  assert.ok(typeof newClick === "function", "#new-btn must bind click handler");
  await newClick();

  const afterNew = scdaw.getProject();
  assert.equal(
    afterNew.tracks.length,
    0,
    "New Project must create a completely blank project with 0 tracks",
  );
  assert.match(
    dialogCalls[0]?.message || "",
    /blank|empty/i,
    "New Project confirmation message should indicate a blank project",
  );

  // Clicking Reset (#reset-btn) must still restore the starter template
  const resetClick = listeners.get("reset-btn")?.click;
  assert.ok(
    typeof resetClick === "function",
    "#reset-btn must bind click handler",
  );
  await resetClick();

  const afterReset = scdaw.getProject();
  assert.ok(
    afterReset.tracks.length > 0,
    "Reset Project must restore the starter template with tracks",
  );
});
