import test from "node:test";
import assert from "node:assert/strict";
import { removeClicksAudio } from "./remove-clicks-audio.js";

test("removeClicksAudio edge cases", () => {
  removeClicksAudio([new Float32Array(4)], {
    threshold: 200,
    maxSpikeWidth: 5,
  });
});
