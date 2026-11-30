import test from "node:test";
import assert from "node:assert/strict";
import { formatValueWithUnit } from "./format-value-with-unit.js";

test("formatValueWithUnit formats all supported units and fallbacks", () => {
  assert.equal(formatValueWithUnit(440.4, "Hz"), "440 Hz");
  assert.equal(formatValueWithUnit(0.25, "s"), "250 ms");
  assert.equal(formatValueWithUnit(1.5, "s"), "1.50 s");
  assert.equal(formatValueWithUnit(6, "dB"), "+6 dB");
  assert.equal(formatValueWithUnit(3.25, "dB"), "+3.3 dB");
  assert.equal(formatValueWithUnit(-12, "db"), "-12 dB");
  assert.equal(formatValueWithUnit(-3.5, "db"), "-3.5 dB");
  assert.equal(formatValueWithUnit(0, "dB"), "0 dB");
  assert.equal(formatValueWithUnit(0.02, "pan"), "C");
  assert.equal(formatValueWithUnit(-0.5, "pan"), "L50");
  assert.equal(formatValueWithUnit(0.75, "pan"), "R75");
  assert.equal(formatValueWithUnit(0.42, "%"), "42%");
  assert.equal(formatValueWithUnit(5), "5");
  assert.equal(formatValueWithUnit(1.234), "1.23");
  assert.equal(formatValueWithUnit(1.234, "Q"), "1.23 Q");
});
