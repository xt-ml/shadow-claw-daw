import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { truncateSilenceAudio } from "./truncate-silence-audio.js";

test("truncateSilenceAudio edge cases", () => {
  const loud = makeSine(400, 440, 8000, 0.8);
  assert.equal(
    truncateSilenceAudio([loud], { sampleRate: 8000, minDurationSec: 0.02 })
      .meta.regionsTruncated,
    0,
  );

  const allSilent = new Float32Array(400);
  const resAllSil = truncateSilenceAudio([allSilent], {
    sampleRate: 8000,
    minDurationSec: 0.01,
    truncateToSec: 0,
  });
  assert.ok(resAllSil.channels[0].length >= 1);

  const trailingSil = new Float32Array(800);
  trailingSil.set(loud, 0);
  const resTrail = truncateSilenceAudio([trailingSil], {
    sampleRate: 8000,
    minDurationSec: 0.02,
    truncateToSec: 0.005,
  });
  assert.ok(resTrail.meta.regionsTruncated >= 1);

  const resKeepAll = truncateSilenceAudio([trailingSil], {
    sampleRate: 8000,
    minDurationSec: 0.02,
    mode: "compress",
    compressPercent: 100,
  });
  assert.equal(resKeepAll.meta.regionsTruncated, 0);
});
