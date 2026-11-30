import test from "node:test";
import assert from "node:assert/strict";
import { generateDtmfAudio } from "./generate-dtmf-audio.js";

test("generateDtmfAudio edge cases", () => {
  generateDtmfAudio();
  generateDtmfAudio({
    sequence: "0123456789*#ABCD-",
    toneDurationSec: 0.01,
    silenceDurationSec: 0.005,
    sampleRate: 8000,
  });
});
