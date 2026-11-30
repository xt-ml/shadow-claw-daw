import test from "node:test";
import assert from "node:assert/strict";
import { processAutotune } from "./process-autotune.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processAutotune edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);
  const silence = new Float32Array(512);

  processAutotune(l, r);
  processAutotune(silence, silence, {
    key: "Z",
    scale: "nonexistent",
    retune: 0.5,
    amount: 0.5,
    shift: 2,
  });
});
