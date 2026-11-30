import test from "node:test";
import assert from "node:assert/strict";
import { processTransientShaper } from "./process-transient-shaper.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processTransientShaper edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);

  const ts0 = processTransientShaper(l, r, { attack: 0, sustain: 0 });
  assert.equal(ts0.outLeft[10], l[10]);
  processTransientShaper(l, r);
  processTransientShaper(l, r, { attack: 0.6, sustain: -0.4 });
});
