import test from "node:test";
import assert from "node:assert/strict";
import { processSidechainDucking } from "./process-sidechain-ducking.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processSidechainDucking edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);
  const silence = new Float32Array(512);

  processSidechainDucking(l, r, l);
  processSidechainDucking(l, r, silence, {
    thresholdDb: -12,
    depthDb: 6,
    attackMs: 2,
    releaseMs: 20,
  });
});
