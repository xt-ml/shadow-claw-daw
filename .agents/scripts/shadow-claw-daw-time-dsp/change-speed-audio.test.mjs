import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { changeSpeedAudio } from "./change-speed-audio.js";

test("changeSpeedAudio edge cases", () => {
  assert.equal(changeSpeedAudio([new Float32Array(0)]).channels[0].length, 0);
  assert.equal(
    changeSpeedAudio([makeSine(64, 440, 8000)], { rate: 1.0 }).channels[0]
      .length,
    64,
  );
});
