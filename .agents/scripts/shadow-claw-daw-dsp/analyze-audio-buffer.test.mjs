import test from "node:test";
import assert from "node:assert/strict";
import { analyzeAudioBuffer } from "./analyze-audio-buffer.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("analyzeAudioBuffer edge cases", () => {
  assert.equal(analyzeAudioBuffer({ left: new Float32Array(0) }).ok, false);
  assert.equal(analyzeAudioBuffer({ left: null }).ok, false);

  const quiet = makeSine(2048, 220, 44100, 0.02);
  const aQuiet = analyzeAudioBuffer({ left: quiet });
  assert.ok(aQuiet.suggestions.some((s) => s.includes("quiet")));

  const hot = makeSine(2048, 440, 44100, 0.985);
  const aHot = analyzeAudioBuffer({ left: hot, right: hot });
  assert.ok(aHot.suggestions.some((s) => s.includes("hot")));

  const clipR = new Float32Array(256);
  clipR.fill(1.0);
  const aClipR = analyzeAudioBuffer({
    left: new Float32Array(256),
    right: clipR,
  });
  assert.equal(aClipR.clipping, true);
});
