import test from "node:test";
import assert from "node:assert/strict";
import { generateToneAudio } from "./generate-tone-audio.js";

test("generateToneAudio edge cases", () => {
  generateToneAudio();
  for (const wf of ["sine", "square", "sawtooth", "triangle", "chirp"]) {
    const t = generateToneAudio({
      waveform: wf,
      durationSec: 0.02,
      sampleRate: 8000,
    });
    assert.ok(t.channels[0].length > 0);
  }
});
