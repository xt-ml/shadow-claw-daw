import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { renderWaveformSvg } from "./render-waveform-svg.js";
import { makeSine } from "../../../../test/helpers/studio-helpers.mjs";

test("renderWaveformSvg", () => {
  const emptySvg = renderWaveformSvg();
  assert.match(emptySvg, /<svg/);

  const fullSvg = renderWaveformSvg({
    channels: [makeSine(220, 8000, 0.5)],
    durationSec: 0.5,
    viewStartSec: 0.05,
    viewEndSec: 0.45,
    selection: { startSec: 0.1, endSec: 0.3 }, // without lengthSec
    clip: {
      id: "c1",
      name: "Guitar",
      fadeIn: 0.05,
      fadeOut: 0.05,
      gainEnvelope: [
        { time: 0.01, value: 1.0 }, // outside viewStartSec
        { time: 0.2, value: 1.5 }, // inside view
        { time: 0.49, value: 0.5 }, // outside viewEndSec
      ],
    },
    sampleRate: 8000,
  });
  assert.match(fullSvg, /scdaw-wave__peak/);
  assert.match(fullSvg, /scdaw-wave__rms/);
  assert.match(fullSvg, /scdaw-wave__selection/);
  assert.match(fullSvg, /scdaw-wave__env-curve/);
  assert.match(fullSvg, /scdaw-wave__env-point/);

  // Selection completely outside viewport -> no selection rect
  const outSelSvg = renderWaveformSvg({
    channels: [makeSine(220, 8000, 0.5)],
    durationSec: 0.5,
    viewStartSec: 0.3,
    viewEndSec: 0.5,
    selection: { startSec: 0.0, endSec: 0.1, lengthSec: 0.1 },
    clip: { id: "c2", name: "Plain" },
    sampleRate: 8000,
  });
  assert.doesNotMatch(outSelSvg, /scdaw-wave__selection/);
});
