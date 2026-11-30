import test from "node:test";
import assert from "node:assert/strict";
import { processVocoder } from "./process-vocoder.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("processVocoder edge cases", () => {
  const l = makeSine(1024, 440, 44100, 0.5);
  const r = makeSine(1024, 440, 44100, 0.5);

  processVocoder(l.subarray(0, 256), r.subarray(0, 256), null, null, {
    bands: 4,
  });
  processVocoder(
    l.subarray(0, 256),
    r.subarray(0, 256),
    l.subarray(0, 256),
    r.subarray(0, 256),
  );
});
