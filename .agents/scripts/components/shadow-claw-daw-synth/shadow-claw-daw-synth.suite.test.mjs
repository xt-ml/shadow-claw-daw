import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawBrowser } from "../shadow-claw-daw-browser/shadow-claw-daw-browser.js";
import { getDeviceChainForTrack } from "../shadow-claw-daw-devices/get-device-chain-for-track.js";
import { getSynthSectionsForInstrument } from "./get-synth-sections-for-instrument.js";
import { shouldPreserveSynthDom } from "./should-preserve-synth-dom.js";
import { computeAdsrSvgPath } from "./compute-adsr-svg-path.js";
import { ShadowClawDawSynth } from "./shadow-claw-daw-synth.js";

test("shadow-claw-daw-synth: pure helpers, mobile-first @container CSS, BEM, ARIA, and PSG registration", async () => {
  const sections = getSynthSectionsForInstrument("tubular");
  assert.equal(sections.length, 4);
  assert.ok(sections.some((s) => s.id === "ops"));

  assert.equal(
    shouldPreserveSynthDom({
      renderedTrackId: "trk_1",
      targetTrackId: "trk_1",
      renderedInstrument: "synth",
      targetInstrument: "synth",
      renderedSection: "osc",
      targetSection: "osc",
      hasContainer: true,
    }),
    true,
  );
  assert.equal(
    shouldPreserveSynthDom({
      renderedTrackId: "trk_1",
      targetTrackId: "trk_1",
      renderedInstrument: "tubular",
      targetInstrument: "tubular",
      renderedSection: "ops",
      targetSection: "ops",
      renderedAlgorithm: 1,
      targetAlgorithm: 5,
      hasContainer: true,
    }),
    false,
  );

  const svgPath = computeAdsrSvgPath({
    attack: 0.05,
    decay: 0.3,
    sustain: 0.6,
    release: 0.4,
  });
  assert.match(svgPath, /^M\s/);
  assert.equal(typeof ShadowClawDawSynth, "function");

  const synthSrc = await fs.readFile(
    new URL("./shadow-claw-daw-synth.js", import.meta.url),
    "utf8",
  );
  assert.match(
    synthSrc,
    /@container shadow-claw-daw-synth\s*\(\s*min-width:\s*640px\s*\)/,
  );
  assert.match(synthSrc, /role=["']tablist["']/);
  assert.match(synthSrc, /role=["']tabpanel["']/);
  assert.match(synthSrc, /aria-pressed/);
  assert.match(synthSrc, /scdaw-synth__op-grid/);

  // Verify PSG in browser & devices
  const browser = new ShadowClawDawBrowser();
  assert.ok(browser._getItems().some((i) => i.kind === "psg"));
  const psgChain = getDeviceChainForTrack({
    id: "trk_psg",
    name: "PSG",
    kind: "synth",
    instrument: "psg",
    params: {},
  });
  assert.equal(psgChain[0].type, "psg");
});
