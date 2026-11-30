import test from "node:test";
import assert from "node:assert/strict";
import { generateNoiseAudio } from "./generate-noise-audio.js";

test("generateNoiseAudio edge cases", () => {
  generateNoiseAudio();
  for (const type of ["white", "pink", "brownian"]) {
    const n = generateNoiseAudio({
      type,
      durationSec: 0.02,
      sampleRate: 8000,
      seed: 0,
    });
    assert.ok(n.channels[0].length > 0);
  }
});
