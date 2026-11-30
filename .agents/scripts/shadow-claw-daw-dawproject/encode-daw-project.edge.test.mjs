import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createProject as createDefaultProject } from "../shadow-claw-daw/create-project.js";
import { decodeDawProject } from "./decode-daw-project.js";
import { encodeDawProject } from "./encode-daw-project.js";

describe("encodeDawProject & decodeDawProject edge cases", () => {
  it("encodes and decodes midiFx, equalizer audioFx, and automation", async () => {
    const proj = createDefaultProject();
    proj.tracks[0].midiFx = [{ type: "arpeggiator", rate: "1/16" }];
    proj.tracks[0].audioFx = [
      {
        type: "equalizer",
        name: "Track EQ",
        bands: [{ type: "bell", freq: 1000, gain: 3, q: 1.2 }],
      },
    ];
    proj.tracks[0].automation = {
      volume: [
        { position: 0, value: 0.8 },
        { position: 960, value: 0.5 },
      ],
    };
    const encoded = await encodeDawProject(proj);
    assert.ok(encoded && encoded.byteLength > 0);
    const decoded = await decodeDawProject(encoded);
    assert.ok(decoded.tracks.length > 0);
  });
});
