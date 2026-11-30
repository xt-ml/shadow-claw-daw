import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { pitchToPianoRollRow } from "./pitch-to-piano-roll-row.js";
import { pianoRollRowToPitch } from "./piano-roll-row-to-pitch.js";
import { computeCellActiveMap } from "./compute-cell-active-map.js";
import { shouldPreserveEditorDom } from "./should-preserve-editor-dom.js";
import { resolveEditorScrollPosition } from "./resolve-editor-scroll-position.js";
import { computeStepVelocity } from "./compute-step-velocity.js";
import { calculateVelocityFromPointer } from "./calculate-velocity-from-pointer.js";

test("shadow-claw-daw-editor: maps MIDI pitch to piano roll row and back", () => {
  // C4 = 60
  const rowC4 = pitchToPianoRollRow(60);
  assert.equal(pianoRollRowToPitch(rowC4), 60);

  // C2 = 36
  const rowC2 = pitchToPianoRollRow(36);
  assert.equal(pianoRollRowToPitch(rowC2), 36);
  assert.ok(
    rowC4 < rowC2,
    "higher pitch should have smaller row index (higher visually on piano roll)",
  );
});

test("shadow-claw-daw-editor: computeCellActiveMap accurately indexes active notes by pitch and step", () => {
  const notes = [
    { pitch: 36, position: 0, duration: 480, velocity: 0.8 },
    { pitch: 40, position: 960, duration: 480, velocity: 0.8 }, // step 4 (960 PPQN)
  ];
  const activeMap = computeCellActiveMap(notes);
  assert.equal(activeMap.has("36:0"), true);
  assert.equal(activeMap.has("40:4"), true);
  assert.equal(activeMap.has("36:1"), false);
  assert.equal(activeMap.has("60:0"), false);
});

test("shadow-claw-daw-editor: shouldPreserveEditorDom prevents tearing down DOM and resetting scroll on note edits", () => {
  // Same track, same step count, skeleton already rendered -> preserve DOM (in-place update)
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_bass",
      renderedSteps: 16,
      targetSteps: 16,
      hasSkeleton: true,
    }),
    true,
  );

  // Different track -> full re-render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_lead",
      renderedSteps: 16,
      targetSteps: 16,
      hasSkeleton: true,
    }),
    false,
  );

  // Different step count (e.g. project resized) -> full re-render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: "trk_bass",
      targetTrackId: "trk_bass",
      renderedSteps: 16,
      targetSteps: 32,
      hasSkeleton: true,
    }),
    false,
  );

  // No skeleton yet -> full render needed
  assert.equal(
    shouldPreserveEditorDom({
      renderedTrackId: null,
      targetTrackId: "trk_bass",
      renderedSteps: null,
      targetSteps: 16,
      hasSkeleton: false,
    }),
    false,
  );
});

test("shadow-claw-daw-editor: resolveEditorScrollPosition preserves scroll position and centers track notes on first view", () => {
  // Existing scroll position is strictly preserved
  assert.equal(
    resolveEditorScrollPosition({
      currentScrollTop: 420,
      notes: [{ pitch: 36, position: 0 }],
      rowHeight: 22,
      viewportHeight: 340,
    }),
    420,
  );

  // If no current scroll (initial load) and track has notes at pitch 36 (C2)
  const initialScroll = resolveEditorScrollPosition({
    currentScrollTop: null,
    notes: [{ pitch: 36, position: 0 }],
    rowHeight: 22,
    viewportHeight: 340,
  });
  assert.ok(
    initialScroll > 400,
    "initial scroll should center around bass note range, not 0",
  );
});

test("shadow-claw-daw-editor: velocity stalks align 1:1 inside .grid-area with .pr-key + .pr-cells geometry and support interactive velocity editing", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");

  // 1. Pure helpers: computeStepVelocity & calculateVelocityFromPointer
  assert.equal(computeStepVelocity([], 0), 0);
  assert.equal(
    computeStepVelocity(
      [
        { position: 0, pitch: 42, velocity: 0.55 },
        { position: 0, pitch: 36, velocity: 0.95 },
      ],
      0,
    ),
    0.95,
    "computeStepVelocity returns max note velocity at a step when multiple notes overlap",
  );

  const stalkRect = { top: 200, bottom: 240, height: 40 };
  assert.equal(
    calculateVelocityFromPointer({ clientY: 200, rect: stalkRect }),
    1.0,
    "Clicking top of velocity stalk sets velocity to 1.0 (100%)",
  );
  assert.equal(
    calculateVelocityFromPointer({ clientY: 220, rect: stalkRect }),
    0.5,
    "Clicking middle of velocity stalk sets velocity to 0.5 (50%)",
  );
  assert.equal(
    calculateVelocityFromPointer({ clientY: 240, rect: stalkRect }),
    0.05,
    "Clicking bottom of velocity stalk clamps velocity to minimum 0.05 (5%)",
  );

  // 2. DOM Alignment inside .grid-area
  await scdaw.sendCommand("reset_project", {});
  const track = scdaw.getProject().tracks[0];
  scdaw.selectTrack(track.id);

  const editor = new ShadowClawDawEditor();
  const stalkHandlers = {};
  const mockStalkStep0 = {
    dataset: { step: "0" },
    getBoundingClientRect: () => ({ top: 200, bottom: 240, height: 40 }),
    addEventListener: (evt, fn) => {
      stalkHandlers[evt] = fn;
    },
  };

  editor.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".vel-stalk") return [mockStalkStep0];
      return [];
    },
  };

  editor.render();

  const html = editor.shadowRoot.innerHTML;
  // .velocity-stalks MUST be rendered inside .grid-area (before closing .grid-area / .editor-container)
  // and MUST contain a 48px .pr-key.vel-key spacer + .pr-cells.vel-cells with min-width: 24px on .vel-stalk
  const gridAreaIndex = html.indexOf('<div class="grid-area">');
  const velocityStalksIndex = html.indexOf('class="velocity-stalks"');
  const editorContainerCloseIndex = html.lastIndexOf(
    "</div>\n        </div>\n      </div>",
  );
  assert.ok(gridAreaIndex !== -1, ".grid-area must exist");
  assert.ok(
    velocityStalksIndex > gridAreaIndex,
    ".velocity-stalks must be inside .grid-area",
  );
  assert.ok(
    velocityStalksIndex < editorContainerCloseIndex,
    ".velocity-stalks must be inside .grid-area, not outside .editor-container",
  );
  assert.match(
    html,
    /class="pr-key vel-key"/,
    ".velocity-stalks must include a sticky 48px .pr-key.vel-key column to align with note rows",
  );
  assert.match(
    html,
    /class="pr-cells vel-cells"/,
    ".velocity-stalks must wrap stalks in .pr-cells.vel-cells to match .pr-row flex geometry",
  );
  assert.match(
    html,
    /\.vel-stalk\s*\{[^}]*min-width:\s*24px/s,
    ".vel-stalk CSS must specify min-width: 24px matching .pr-cell",
  );

  // 3. Interactive velocity adjustment via pointerdown on .vel-stalk
  assert.equal(
    typeof stalkHandlers.pointerdown,
    "function",
    ".vel-stalk must bind pointerdown listener for interactive velocity editing",
  );
  stalkHandlers.pointerdown({
    clientY: 220,
    preventDefault: () => {},
  });
  await new Promise((r) => setTimeout(r, 10));

  const updatedTrack = scdaw
    .getProject()
    .tracks.find((t) => t.id === editor._selectedTrackId);
  const step0Notes = updatedTrack.notes.filter((n) => n.position === 0);
  assert.ok(step0Notes.length > 0, "Selected track has note(s) at step 0");
  assert.equal(
    step0Notes[0].velocity,
    0.5,
    "Pointerdown at vertical midpoint of .vel-stalk updates step 0 note velocity to 0.5",
  );
});

test("Performance: shadow-claw-daw-editor._syncNotes() pre-indexes step velocities in O(N) and runs < 25ms on 108 bars", async () => {
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");

  const notes = [];
  for (let i = 0; i < 2000; i++) {
    notes.push({
      position: i * 240,
      duration: 240,
      pitch: 48 + (i % 24),
      velocity: 0.8,
    });
  }
  const track = { id: "trk_0", name: "Banjo", notes };
  const numSteps = 108 * 16; // 1,728 steps

  const makeMockCell = (pitch, step) => ({
    dataset: { pitch: String(pitch), step: String(step) },
    classList: { toggle() {} },
  });
  const cells = [];
  for (let p = 36; p <= 72; p++) {
    for (let s = 0; s < 100; s++) {
      cells.push(makeMockCell(p, s));
    }
  }
  const bars = Array.from({ length: numSteps }, () => ({ style: {} }));
  const stalks = Array.from({ length: numSteps }, () => ({
    classList: { toggle() {} },
    title: "",
  }));

  const editor = new ShadowClawDawEditor();
  editor.shadowRoot = {
    getElementById: () => null,
    querySelectorAll: (sel) => {
      if (sel === ".pr-cell") return cells;
      if (sel === ".vel-bar") return bars;
      if (sel === ".vel-stalk") return stalks;
      return [];
    },
  };

  const startMs = performance.now();
  editor._syncNotes(track, numSteps);
  const elapsedMs = performance.now() - startMs;

  assert.ok(
    elapsedMs < 25,
    `Expected _syncNotes on 108 bars / 2,000 notes to run in < 25ms, took ${elapsedMs.toFixed(2)}ms`,
  );
});

test("shadow-claw-daw-editor & shadow-claw-daw-sequencer: honor signature-aware stepsPerBar (3/4 = 12 steps per bar)", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");
  const { ShadowClawDawSequencer } =
    await import("../shadow-claw-daw-sequencer.js");

  await scdaw.resetProject({ template: "starter" });
  await scdaw.sendCommand("set_transport", {
    lengthBars: 2,
    signature: [3, 4],
  });

  const editor = new ShadowClawDawEditor();
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();
  assert.equal(editor._renderedNumSteps, 24);

  const seq = new ShadowClawDawSequencer();
  seq.shadowRoot = {
    innerHTML: "",
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  seq.render();
  const stepMatches =
    seq.shadowRoot.innerHTML.match(/data-step="(\d+)"/g) || [];
  const maxStep = Math.max(
    ...stepMatches.map((m) => Number(m.match(/data-step="(\d+)"/)[1])),
  );
  assert.equal(maxStep, 23); // 0..23 = 24 steps for 2 bars of 3/4
});

test("shadow-claw-daw-editor: chord selector (#add-chord-select) offers all 12 major and 12 minor chords and inserts selected chord notes", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");
  const { CHORD_OPTIONS } = await import("./chord-options.js");
  const { buildChordNotes } = await import("./build-chord-notes.js");

  assert.ok(Array.isArray(CHORD_OPTIONS), "CHORD_OPTIONS must be exported");
  assert.equal(
    CHORD_OPTIONS.length,
    24,
    "Must provide all 12 major and 12 minor chords",
  );

  // Verify triad intervals for C Major and C Minor
  const cMaj = buildChordNotes("C:maj");
  assert.deepEqual(
    cMaj.map((n) => n.pitch),
    [48, 52, 55],
  );
  const cMin = buildChordNotes("C:min");
  assert.deepEqual(
    cMin.map((n) => n.pitch),
    [48, 51, 55],
  );

  await scdaw.resetProject({ template: "empty" });
  await scdaw.sendCommand("set_transport", { lengthBars: 2 });
  const addRes = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Chord Synth",
  });
  const trackId = addRes.trackId;

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    value: "",
  });

  const editor = new ShadowClawDawEditor();
  editor._selectedTrackId = trackId;
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();

  assert.match(
    editor.shadowRoot.innerHTML,
    /<select[^>]+id="add-chord-select"/,
    "Must render #add-chord-select instead of static C Minor button",
  );
  assert.doesNotMatch(
    editor.shadowRoot.innerHTML,
    /id="add-chord-btn"/,
    "Must replace #add-chord-btn with #add-chord-select",
  );
  assert.match(editor.shadowRoot.innerHTML, /C Major/);
  assert.match(editor.shadowRoot.innerHTML, /F# Minor/);
  assert.match(editor.shadowRoot.innerHTML, /B Major/);
  assert.match(editor.shadowRoot.innerHTML, /B Minor/);

  editor._attachEventListeners();
  const onChange = listeners.get("add-chord-select")?.change;
  assert.ok(
    typeof onChange === "function",
    "#add-chord-select must bind change listener",
  );

  const selectTarget = { value: "G:maj" };
  await onChange({ target: selectTarget });
  assert.equal(
    selectTarget.value,
    "",
    "Select should reset to placeholder after inserting chord",
  );

  const track = scdaw.getProject().tracks.find((t) => t.id === trackId);
  assert.deepEqual(
    track.notes.map((n) => n.pitch).sort((a, b) => a - b),
    [55, 59, 62],
    "Selecting G:maj should insert G3, B3, D4 into the track",
  );
});

test("shadow-claw-daw-editor: chord selector inserts chord at current timeline playhead position (e.g. Measure 1 then Measure 2)", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { PPQN } = await import("../../shadow-claw-daw/ppqn.js");
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");

  await scdaw.resetProject({ template: "empty" });
  await scdaw.sendCommand("set_transport", { lengthBars: 2 });
  const addRes = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Chord Synth",
  });
  const trackId = addRes.trackId;

  const listeners = new Map();
  const makeEl = (id) => ({
    addEventListener(type, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[type] = fn;
    },
    value: "",
  });

  const editor = new ShadowClawDawEditor();
  editor._selectedTrackId = trackId;
  editor.shadowRoot = {
    innerHTML: "",
    getElementById: (id) => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  editor.render();
  editor._attachEventListeners();

  const onChange = listeners.get("add-chord-select")?.change;
  assert.ok(typeof onChange === "function");

  // Measure 1 (position 0) -> C Minor
  scdaw.seek(0);
  await onChange({ target: { value: "C:min" } });

  // Measure 2 (position PPQN.Bar = 3840 in 4/4) -> C Major
  scdaw.seek(PPQN.Bar);
  await onChange({ target: { value: "C:maj" } });

  const track = scdaw.getProject().tracks.find((t) => t.id === trackId);
  const bar1Notes = track.notes
    .filter((n) => n.position === 0)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);
  const bar2Notes = track.notes
    .filter((n) => n.position === PPQN.Bar)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);

  assert.deepEqual(
    bar1Notes,
    [48, 51, 55],
    "Measure 1 should have C Minor chord at position 0",
  );
  assert.deepEqual(
    bar2Notes,
    [48, 52, 55],
    "Measure 2 should have C Major chord at position PPQN.Bar (3840)",
  );
});

test("shadow-claw-daw-editor & shadow-claw-daw-sequencer: audition note via scdaw.previewNote only when adding a note (toggled === 'on')", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawEditor } = await import("./shadow-claw-daw-editor.js");
  const { ShadowClawDawSequencer } =
    await import("../shadow-claw-daw-sequencer.js");

  await scdaw.sendCommand("new_project", {
    name: "Audition Test",
    template: "empty",
    clear: true,
  });
  const added = await scdaw.sendCommand("add_track", {
    kind: "synth",
    name: "Lead",
  });
  const trackId = added.trackId;
  scdaw.selectTrack(trackId);

  const previewCalls = [];
  const origPreview = scdaw.previewNote.bind(scdaw);
  scdaw.previewNote = (tId, pitch, vel, dur) => {
    previewCalls.push({ tId, pitch, vel, dur });
    return null;
  };

  try {
    // 1. Piano Roll (.pr-cell) click -> add note (auditions), click again -> remove note (silent)
    const cellClickListeners = [];
    const mockCell = {
      dataset: { pitch: "64", step: "0" },
      addEventListener(type, fn) {
        if (type === "click") cellClickListeners.push(fn);
      },
    };
    const fakeEditor = {
      _selectedTrackId: trackId,
      shadowRoot: {
        getElementById: () => null,
        querySelectorAll: (sel) => (sel === ".pr-cell" ? [mockCell] : []),
        querySelector: () => null,
      },
    };
    ShadowClawDawEditor.prototype._attachEventListeners.call(fakeEditor);
    assert.equal(cellClickListeners.length, 1);

    await cellClickListeners[0]({ preventDefault() {} });
    assert.equal(
      previewCalls.length,
      1,
      "Adding a note in Piano Roll must audition it",
    );
    assert.equal(previewCalls[0].tId, trackId);
    assert.equal(previewCalls[0].pitch, 64);

    await cellClickListeners[0]({ preventDefault() {} });
    assert.equal(
      previewCalls.length,
      1,
      "Removing a note in Piano Roll must NOT audition",
    );

    // 2. Step Sequencer (.seq-cell) click -> add note (auditions), click again -> remove note (silent)
    let gridClickHandler = null;
    const mockGrid = {
      addEventListener(type, fn) {
        if (type === "click") gridClickHandler = fn;
      },
    };
    const fakeSeq = Object.create(ShadowClawDawSequencer.prototype);
    fakeSeq.shadowRoot = {
      innerHTML: "",
      querySelector: (sel) => (sel === ".grid-container" ? mockGrid : null),
      querySelectorAll: () => [],
    };
    fakeSeq.render();
    assert.ok(typeof gridClickHandler === "function");

    const seqCellTarget = {
      closest: (sel) =>
        sel === ".seq-cell"
          ? { dataset: { track: trackId, pitch: "67", step: "4" } }
          : null,
    };
    await gridClickHandler({ target: seqCellTarget });
    assert.equal(
      previewCalls.length,
      2,
      "Adding a note in Step Sequencer must audition it",
    );
    assert.equal(previewCalls[1].pitch, 67);

    await gridClickHandler({ target: seqCellTarget });
    assert.equal(
      previewCalls.length,
      2,
      "Removing a note in Step Sequencer must NOT audition",
    );
  } finally {
    scdaw.previewNote = origPreview;
  }
});
