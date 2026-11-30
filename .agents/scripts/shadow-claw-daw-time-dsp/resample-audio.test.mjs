import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { resampleAudio } from "./resample-audio.js";

test("resampleAudio edge cases", () => {
  assert.equal(resampleAudio([new Float32Array(0)]).meta.outputFrames, 0);
  assert.equal(
    resampleAudio([makeSine(64, 440, 8000)], { targetLength: 32 }).meta
      .outputFrames,
    32,
  );
});
