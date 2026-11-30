import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compileSong } from "./compile-song.js";

describe("compileSong style presets", () => {
  it("exercises additional styles in compileSong", () => {
    for (const style of [
      "hiphop",
      "house",
      "rock",
      "jazz",
      "synthwave",
      "dnb",
      "ambient",
      "reggae",
      "pop",
      "trap",
    ]) {
      const song = compileSong({
        title: `Test ${style}`,
        bpm: 120,
        style,
        progression: "C | G | Am | F",
        bars: 4,
      });
      assert.ok(song.tracks.length > 0);
    }
  });
});
