import test from "node:test";
import assert from "node:assert/strict";
import { compileSong } from "./compile-song.js";

test("covers default spec, funk/shuffle feels, multi-chord bars, compound meters, synth engine, riffs, and missing form sections", () => {
  // 1. Default empty spec
  const defProj = compileSong();
  assert.ok(defProj.tracks.length >= 3);

  // 2. Funk feel, 2-chord and 3-chord bars, riffs instead of motifs, missing form section, synth soundEngine
  const funkProj = compileSong({
    title: "",
    bpm: 0,
    feel: "funk",
    key: "ZZ",
    scale: "unknown-scale",
    soundEngine: "synth",
    legato: true,
    instruments: {
      drums: "synth",
      bass: "synth",
      rhythm: "synth",
      lead: "synth",
    },
    riffs: {
      lead: "C4:8 D4:8 E4:8 G4:8",
      bass: "C2:4 G2:4",
      rhythm: "C3:4 F3:4",
    },
    sections: [
      {
        name: "verse",
        bars: 2,
        chords: "C G | Am F G | C",
        energy: 0.4,
      },
      {
        name: "chorus",
        bars: 2,
        chords: "F | G",
        energy: 0.9,
      },
    ],
    form: ["verse", "bridge-missing", "chorus"],
    seed: 123,
  });
  assert.equal(funkProj.name, "Untitled Song");
  assert.equal(funkProj.bpm, 120);
  assert.equal(funkProj.tracks.length, 4);

  // 3. Compound 6/8 and 12/8 with shuffle feel and procedural lead (energy >= 0.6, no lead motif)
  const compoundProj = compileSong({
    title: "Compound Shuffle",
    bpm: 95,
    signature: [12, 8],
    feel: "shuffle",
    key: "E",
    scale: "minor",
    instruments: { lead: "overdriven-guitar" },
    sections: [
      { name: "a", bars: 2, chords: "Em | C | G | D", energy: 0.85 },
      { name: "b", bars: 0, chords: "", energy: 0.3 },
    ],
    form: ["a", "b"],
    seed: 7,
  });
  assert.ok(compoundProj.tracks.length >= 4);

  // 4. Short bar signature (e.g., 2/4) and 6/8 with ballad feel
  const balladProj = compileSong({
    title: "Ballad 6/8",
    bpm: 72,
    signature: [6, 8],
    feel: "ballad",
    sections: [
      { name: "main", bars: 2, chords: "Am | F | C | G", energy: 0.75 },
    ],
    seed: 99,
  });
  assert.ok(balladProj.tracks.length >= 3);
});
