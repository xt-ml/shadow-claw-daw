import test from "node:test";
import assert from "node:assert/strict";
import { encodeDawProject } from "./encode-daw-project.js";
import { decodeDawProject } from "./decode-daw-project.js";

test("covers fallback defaults and optional attributes in encodeDawProject", async () => {
  // Minimal project exercising all top-level fallbacks (no bpm, name, title, signature, lengthBars, tracks, master)
  const emptyBuf = encodeDawProject({});
  assert.ok(emptyBuf.byteLength > 0);
  const decodedEmpty = await decodeDawProject(emptyBuf);
  assert.equal(decodedEmpty.bpm, 120);

  // Project with title fallback, missing track id/name, midiFx without type, equalizer with empty band defaults,
  // audio clip with fadeOut-only, gainEnvelope missing value, automation missing value, labels missing id/title/endBeat
  const richBuf = encodeDawProject(
    {
      title: "Fallback Title",
      bpm: 0,
      signature: [0, 0],
      lengthBars: 0,
      master: {},
      tracks: [
        {
          id: "",
          name: "",
          kind: "synth",
          midiFx: [{}],
          audioFx: [
            {
              type: "equalizer",
              bands: [
                {},
                { type: "lowshelf", order: 4, freq: 120, gain: 3, q: 0.7 },
              ],
            },
            { type: "", id: "fx1" },
          ],
          notes: [
            { position: 0, duration: 480, pitch: 60, velocity: 0 },
            { position: 480, duration: 480, pitch: 64, velocity: 100 },
          ],
          audioClips: [
            {
              time: 0,
              duration: 0,
              name: "",
              sample: "",
              fadeOut: 0.25,
              fadeOutType: "linear",
              gainEnvelope: [{ time: 0 }, { time: 1, value: 0.5 }],
            },
          ],
          automation: {
            volume: [{ time: 0 }, { time: 2, value: 0.8 }],
            cutoff: [{ time: 0, value: 1200 }],
            emptyLane: [],
          },
        },
      ],
      labels: [
        { startBeat: 0 },
        {
          id: "lbl-1",
          title: "Chorus",
          startBeat: 4,
          endBeat: 8,
          color: "#ff0000",
          lowFrequency: 100,
          highFrequency: 4000,
        },
      ],
    },
    { loops: 0, bakeMidiFx: false, bakeSwing: false },
  );

  assert.ok(richBuf.byteLength > 0);
  const decoded = await decodeDawProject(richBuf);
  assert.equal(decoded.name, "Fallback Title");
  assert.equal(decoded.labels.length, 2);
});
