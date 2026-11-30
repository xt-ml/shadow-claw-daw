import test from "node:test";
import assert from "node:assert/strict";
import { processTidal } from "./process-tidal.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processTidal edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);

  processTidal(l, r);
  processTidal(l, r, {
    rate: "1/4",
    offset: -180,
    channelOffset: -90,
    slope: -0.4,
  });
});
