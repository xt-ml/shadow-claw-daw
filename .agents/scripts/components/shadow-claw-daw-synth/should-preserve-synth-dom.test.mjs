import test from "node:test";
import assert from "node:assert/strict";
import { shouldPreserveSynthDom } from "./should-preserve-synth-dom.js";

test("shouldPreserveSynthDom", () => {
  assert.equal(shouldPreserveSynthDom(), false);
  const baseOpts = {
    renderedTrackId: "t1",
    targetTrackId: "t1",
    renderedInstrument: "synth",
    targetInstrument: "synth",
    renderedSection: "osc",
    targetSection: "osc",
    renderedAlgorithm: 1,
    targetAlgorithm: 1,
    renderedLockSig: "",
    targetLockSig: "",
    hasContainer: true,
  };
  assert.equal(shouldPreserveSynthDom(baseOpts), true);
  assert.equal(
    shouldPreserveSynthDom({ ...baseOpts, hasContainer: false }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({ ...baseOpts, renderedTrackId: null }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({ ...baseOpts, targetTrackId: "t2" }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({ ...baseOpts, targetInstrument: "psg" }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({ ...baseOpts, targetSection: "filter" }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({
      ...baseOpts,
      renderedInstrument: "tubular",
      targetInstrument: "tubular",
      renderedAlgorithm: 1,
      targetAlgorithm: 2,
    }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({
      ...baseOpts,
      renderedInstrument: "tubular",
      targetInstrument: "tubular",
      renderedAlgorithm: 5,
      targetAlgorithm: 5,
    }),
    true,
  );
  assert.equal(
    shouldPreserveSynthDom({
      ...baseOpts,
      renderedSection: "mod",
      targetSection: "mod",
      renderedLockSig: "0:{}",
      targetLockSig: "1:{}",
    }),
    false,
  );
  assert.equal(
    shouldPreserveSynthDom({
      ...baseOpts,
      renderedSection: "mod",
      targetSection: "mod",
      renderedLockSig: '0:{"cutoff":500}',
      targetLockSig: '0:{"cutoff":500}',
    }),
    true,
  );
});
