import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { pitchShiftAudio } from "./pitch-shift-audio.js";

test("pitchShiftAudio edge cases", () => {
  assert.equal(
    pitchShiftAudio([makeSine(128, 440, 8000)], { semitones: 0 }).channels[0]
      .length,
    128,
  );
});
