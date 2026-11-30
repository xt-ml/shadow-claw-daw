import test from "node:test";
import assert from "node:assert/strict";
import { extractDroppedAudioFiles } from "./extract-dropped-audio-files.js";

test("extractDroppedAudioFiles", () => {
  assert.deepEqual(extractDroppedAudioFiles(null), []);
  assert.equal(
    extractDroppedAudioFiles({
      files: [
        { type: "audio/wav", name: "a.bin" },
        { type: "application/ogg", name: "b.bin" },
        { type: "", name: "c.mp3" },
        { type: "text/plain", name: "d.txt" },
        {},
      ],
    }).length,
    3,
  );
});
