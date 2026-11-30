import test from "node:test";
import assert from "node:assert/strict";
import { processMaximizer } from "./process-maximizer.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processMaximizer edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);

  processMaximizer(l, r);
});
