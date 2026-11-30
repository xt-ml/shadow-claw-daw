import test from "node:test";
import assert from "node:assert/strict";
import { compileSong } from "./compile-song.js";

test("compileSong edge cases", () => {
  const compiled = compileSong({
    title: "Coverage Song",
    bpm: 120,
    style: "lofi",
    progression: "Dm7 | G7 | Cmaj7 | A7",
    melodyMotif: "C5:8 E5:8 G5:4 r:4",
    bassMotif: "C2:4 G2:4",
    sections: [
      { name: "intro", bars: 2, energy: 0.3 },
      { name: "verse", bars: 4, energy: 0.7 },
      { name: "chorus", bars: 4, energy: 1.0 },
      { name: "outro", bars: 2, energy: 0.4 },
    ],
  });
  assert.ok(compiled.tracks.length > 0);
});
