import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { timeStretchWsola } from "./time-stretch-wsola.js";

test("timeStretchWsola edge cases", () => {
  assert.equal(timeStretchWsola([new Float32Array(0)]).channels[0].length, 0);
  assert.equal(
    timeStretchWsola([makeSine(128, 440, 8000)], { tempoRatio: 1.0 })
      .channels[0].length,
    128,
  );
});
