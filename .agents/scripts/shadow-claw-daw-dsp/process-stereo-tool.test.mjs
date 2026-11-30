import test from "node:test";
import assert from "node:assert/strict";
import { processStereoTool } from "./process-stereo-tool.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processStereoTool edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);

  const st = processStereoTool(l, r, 1.5, 0.25, true, true);
  assert.equal(st.outLeft.length, l.length);
});
