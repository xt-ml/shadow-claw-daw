import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyChordStrum } from "./apply-chord-strum.js";
import { applyHumanize } from "./apply-humanize.js";
import { applyNoteFilter } from "./apply-note-filter.js";
import { applyZeitgeistGroove } from "./apply-zeitgeist-groove.js";

describe("note processing helpers", () => {
  it("covers applyHumanize, applyZeitgeistGroove templates, applyChordStrum, and applyNoteFilter", () => {
    const notes = [
      { position: 0, duration: 240, pitch: 60, velocity: 0.8 },
      { position: 240, duration: 240, pitch: 64, velocity: 0.8 },
      { position: 720, duration: 240, pitch: 67, velocity: 0.8 },
    ];
    assert.equal(
      applyHumanize(notes, { timingTicks: 0, velocity: 0 }).length,
      3,
    );
    assert.equal(
      applyHumanize(notes, { timingTicks: 10, velocity: 0 }).length,
      3,
    );
    assert.equal(
      applyHumanize(notes, { timingTicks: 0, velocity: 10 }).length,
      3,
    );

    // applyZeitgeistGroove all templates
    for (const tpl of [
      "straight",
      "mpc60",
      "sp1200",
      "swing16",
      "shuffle",
      "laidback",
      "rushed",
      "scurve",
      "power",
    ]) {
      assert.equal(
        applyZeitgeistGroove(notes, { template: tpl, amount: 0.5 }).length,
        3,
      );
    }
    assert.equal(applyZeitgeistGroove(notes, { amount: 0 }).length, 3);

    // applyChordStrum, applyNoteFilter
    assert.ok(
      applyChordStrum(notes, { direction: "down", spreadTicks: 20 }).length >=
        3,
    );
    assert.equal(
      applyNoteFilter(notes, { minPitch: 60, maxPitch: 67 }).length,
      3,
    );
  });
});
