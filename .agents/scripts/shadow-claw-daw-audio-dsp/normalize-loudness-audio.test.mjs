import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { normalizeLoudnessAudio } from "./normalize-loudness-audio.js";

test("normalizeLoudnessAudio edge cases", () => {
  const ch = [makeSine(256, 440, 22050, 0.5)];
  const silence = [new Float32Array(256)];

  const nl1 = normalizeLoudnessAudio(silence, {
    mode: "lufs",
    sampleRate: 22050,
  });
  assert.equal(nl1.meta.gainAppliedDb, 0);
  const nl2 = normalizeLoudnessAudio(silence, { mode: "rms" });
  assert.equal(nl2.meta.gainAppliedDb, 0);
  normalizeLoudnessAudio(ch, { mode: "rms", targetRmsDb: -12 });
});
