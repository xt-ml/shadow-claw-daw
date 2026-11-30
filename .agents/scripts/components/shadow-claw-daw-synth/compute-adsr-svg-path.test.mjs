import test from "node:test";
import assert from "node:assert/strict";
import { computeAdsrSvgPath } from "./compute-adsr-svg-path.js";

test("computeAdsrSvgPath", () => {
  const defPath = computeAdsrSvgPath();
  assert.match(defPath, /^M .* L .* L .* L .* L /);
  const zeroPath = computeAdsrSvgPath({
    attack: 0,
    decay: 0,
    sustain: 0,
    release: 0,
    width: 10,
    height: 5,
  });
  assert.match(zeroPath, /^M /);
  const clampedPath = computeAdsrSvgPath({
    attack: 0.5,
    decay: 0.4,
    sustain: 1.5,
    release: 0.8,
    width: 300,
    height: 120,
  });
  assert.match(clampedPath, /^M 10\.0 110\.0/);
  const nullSustainPath = computeAdsrSvgPath({ sustain: null });
  assert.match(nullSustainPath, /^M /);
});
