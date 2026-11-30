import test from "node:test";
import assert from "node:assert/strict";
import { renderClipFadeOverlaySvg } from "./render-clip-fade-overlay-svg.js";

test("renderClipFadeOverlaySvg", () => {
  assert.equal(renderClipFadeOverlaySvg(null), "");
  assert.equal(renderClipFadeOverlaySvg({ duration: 4 }), "");
  assert.equal(renderClipFadeOverlaySvg({ duration: -1, fadeIn: 0.5 }), "");
  const svg = renderClipFadeOverlaySvg(
    {
      duration: 4,
      fadeIn: 0.5,
      fadeInType: "exponential",
      fadeOut: 0.5,
      fadeOutType: "logarithmic",
      gainEnvelope: [
        { time: 0, gain: 1 },
        { time: 1, gain: 0.5 },
      ],
    },
    120,
  );
  assert.ok(svg.includes("<path"));
  assert.ok(svg.includes("<polyline"));
});
