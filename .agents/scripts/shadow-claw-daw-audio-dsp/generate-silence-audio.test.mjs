import test from "node:test";
import assert from "node:assert/strict";
import { generateSilenceAudio } from "./generate-silence-audio.js";

test("generateSilenceAudio edge cases", () => {
  generateSilenceAudio();
});
