import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { filterBrowserItems } from "./filter-browser-items.js";
import { ShadowClawDawBrowser } from "./shadow-claw-daw-browser.js";

test("shadow-claw-daw-browser: filters presets, instruments, and FX items by category tab and query", () => {
  const items = [
    { id: "p1", name: "Techno Bass", type: "preset", category: "Bass" },
    { id: "p2", name: "Pop Pluck", type: "preset", category: "Pluck" },
    { id: "d1", name: "Vaporisateur", type: "device", category: "Instrument" },
    { id: "d2", name: "Fold", type: "device", category: "Audio FX" },
    { id: "s1", name: "909 Kick", type: "sample", category: "Drums" },
  ];

  // Tab filter: presets
  const presetsOnly = filterBrowserItems(items, "", "presets");
  assert.equal(presetsOnly.length, 2);
  assert.equal(presetsOnly[0].id, "p1");

  // Tab filter: devices
  const devicesOnly = filterBrowserItems(items, "", "devices");
  assert.equal(devicesOnly.length, 2);

  // Search query filter
  const queryMatch = filterBrowserItems(items, "bass", "all");
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].name, "Techno Bass");
});

test("shadow-claw-daw-browser: exposes Techno-Bass (Groove) Genre Template without duplicate Techno Bass Synth Preset", () => {
  const browserItems = ShadowClawDawBrowser.prototype._getItems.call({
    _activeTab: "presets",
    _conversationFiles: [],
  });

  const synthTechno = browserItems.find(
    (item) =>
      item.id === "preset_techno-bass" ||
      (item.name === "TECHNO BASS" && item.category === "Synth Preset"),
  );
  assert.equal(synthTechno, undefined);

  const genreTechno = browserItems.find(
    (item) => item.id === "genre_techno-bass",
  );
  assert.ok(genreTechno);
  assert.equal(genreTechno.name, "TECHNO-BASS (Groove)");
  assert.equal(genreTechno.category, "Genre Template");
});

test("shadow-claw-daw-browser & shadow-claw-daw-workbench: mobile-first container query height capping and internal scroll containment", async () => {
  const [workbenchContent, browserContent] = await Promise.all([
    fs.readFile(
      new URL(
        "../shadow-claw-daw-workbench/shadow-claw-daw-workbench.js",
        import.meta.url,
      ),
      "utf-8",
    ),
    fs.readFile(
      new URL("./shadow-claw-daw-browser.js", import.meta.url),
      "utf-8",
    ),
  ]);

  // 1. Mobile-First base styles for #browser-container in workbench
  // Bounded height cap so browser does not push workspace out of view on mobile
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*max-height:\s*clamp\(/,
    "#browser-container must enforce a mobile-first bounded max-height with clamp()",
  );
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*overflow:\s*hidden/,
    "#browser-container must enforce overflow: hidden to contain scrollable children",
  );
  assert.match(
    workbenchContent,
    /#browser-container\s*\{[^}]*min-height:\s*0/,
    "#browser-container must enforce min-height: 0 to allow flex/grid shrinking",
  );

  // 2. Progressive enhancement for tablet/desktop in @container shadow-claw-daw-workbench (min-width: 640px)
  // Height is capped relative to center-stack UI elements and viewport
  assert.match(
    workbenchContent,
    /@container shadow-claw-daw-workbench\s*\(\s*min-width:\s*640px\s*\)\s*\{[\s\S]*?#browser-container\s*\{[^}]*max-height:\s*var\(--center-stack-h/,
    "#browser-container must cap height relative to center-stack UI elements (--center-stack-h) at >= 640px container width",
  );

  // 3. Dynamic height synchronization: workbench measures #center-stack and sets --center-stack-h
  assert.match(
    workbenchContent,
    /--center-stack-h/,
    "Workbench must define and update --center-stack-h CSS variable",
  );

  // 4. shadow-claw-daw-browser internal styles: :host and inner panel must not expand unboundedly
  assert.match(
    browserContent,
    /:host\s*\{[^}]*min-height:\s*0/,
    "shadow-claw-daw-browser :host must declare min-height: 0",
  );
  assert.match(
    browserContent,
    /:host\s*\{[^}]*max-height:\s*100%/,
    "shadow-claw-daw-browser :host must declare max-height: 100%",
  );
  assert.match(
    browserContent,
    /:host\s*\{[^}]*overflow:\s*hidden/,
    "shadow-claw-daw-browser :host must declare overflow: hidden",
  );

  // 5. shadow-claw-daw-browser item list: flex shrink and scroll containment per modern-web-guidance
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*min-height:\s*0/,
    ".item-list must declare min-height: 0 so flex child shrinks and scrolls",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*overflow-y:\s*auto/,
    ".item-list must declare overflow-y: auto",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*overscroll-behavior:\s*contain/,
    ".item-list must declare overscroll-behavior: contain to prevent scroll chaining",
  );
  assert.match(
    browserContent,
    /\.item-list\s*\{[^}]*scrollbar-gutter:\s*stable/,
    ".item-list must declare scrollbar-gutter: stable to prevent layout shifts",
  );

  // 6. Fixed elements inside shadow-claw-daw-browser must have flex-shrink: 0
  assert.match(
    browserContent,
    /\.scdaw-browser__header[^}]*flex-shrink:\s*0/,
    "Browser header must declare flex-shrink: 0",
  );
  assert.match(
    browserContent,
    /\.search-box[^}]*flex-shrink:\s*0/,
    "Search box must declare flex-shrink: 0",
  );

  // 7. Internal container query @container shadow-claw-daw-browser (min-width: ...) for component-level reactivity
  assert.match(
    browserContent,
    /@container shadow-claw-daw-browser\s*\(\s*min-width:\s*\d+px\s*\)/,
    "shadow-claw-daw-browser must declare internal mobile-first container query @container shadow-claw-daw-browser",
  );
});

test("shadow-claw-daw-browser: _getItems lists all 9 roster instruments, Audio FX, and MIDI FX", () => {
  const browser = new ShadowClawDawBrowser();
  const items = browser._getItems();
  const deviceItems = items.filter((i) => i.type === "devices");

  // Roster instruments
  const instKinds = [
    "808",
    "cubed",
    "pluck",
    "tubular",
    "neon",
    "noise-pad",
    "korpus",
    "nano",
    "soundfont",
    "synth",
    "drums",
  ];
  for (const kind of instKinds) {
    const found = deviceItems.find((i) => i.kind === kind);
    assert.ok(found, `Instrument kind '${kind}' missing from browser devices`);
    assert.equal(found.category, "Instrument");
  }

  // Audio FX
  const fxTypes = [
    "autotune",
    "vocoder",
    "maximizer",
    "tidal",
    "transient",
    "sidechain",
  ];
  for (const fx of fxTypes) {
    const found = deviceItems.find(
      (i) => i.id === `fx_${fx}` || i.name.toLowerCase().includes(fx),
    );
    assert.ok(found, `Audio FX '${fx}' missing from browser devices`);
    assert.equal(found.category, "Audio FX");
  }

  // MIDI FX
  const mfxTypes = ["zeitgeist", "notefilter", "chord", "humanize"];
  for (const mfx of mfxTypes) {
    const found = deviceItems.find(
      (i) => i.id === `mfx_${mfx}` || i.name.toLowerCase().includes(mfx),
    );
    assert.ok(found, `MIDI FX '${mfx}' missing from browser devices`);
    assert.equal(found.category, "MIDI FX");
  }
});
