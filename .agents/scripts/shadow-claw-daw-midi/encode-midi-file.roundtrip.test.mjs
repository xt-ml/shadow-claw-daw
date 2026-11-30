import test from "node:test";
import assert from "node:assert/strict";
import { encodeMidiFile } from "./encode-midi-file.js";
import { midiToProject } from "./midi-to-project.js";

test("encodeMidiFile and midiToProject multi-track round-trip", () => {
  // Multi-track Format 1 + Format 0 encodeMidiFile with >10 melodic tracks (skips ch 9), drums, maps, programs
  const manyTracks = [
    {
      id: "drums",
      name: "Drums 1",
      kind: "drums",
      type: "drums",
      notes: [{ position: 0, duration: 240, pitch: 36, velocity: 100 }],
    },
    {
      id: "drums2",
      name: "Percussion Kit",
      kind: "drums",
      type: "drums",
      notes: [{ position: 240, duration: 240, pitch: 38, velocity: 0.7 }],
    },
  ];
  for (let i = 0; i < 11; i++) {
    manyTracks.push({
      id: `synth_${i}`,
      name: `Synth ${i}`,
      kind: "synth",
      params: i === 0 ? { program: 12 } : {},
      notes: [
        {
          position: 0,
          duration: 240,
          pitch: 60 + i,
          velocity: i === 0 ? 110 : 0.8,
        },
        { position: 240, duration: 240, pitch: 60 + i, velocity: 0.8 },
      ],
    });
  }
  const richProject = {
    name: "Rich SMF",
    bpm: 128,
    signature: [4, 4],
    lengthBars: 2,
    tempoMap: [
      { pulse: 0, bpm: 128 },
      { pulse: 960, bpm: 140 },
    ],
    signatureMap: [
      { pulse: 0, signature: [4, 4] },
      { pulse: 960, signature: [3, 4] },
    ],
    tracks: manyTracks,
  };
  const smf1 = encodeMidiFile(richProject, { format: 1 });
  const smf0 = encodeMidiFile(richProject, { format: 0 });
  assert.ok(smf1.byteLength > 14);
  assert.ok(smf0.byteLength > 14);

  const projFromSmf1 = midiToProject(smf1, { title: "Imported Rich" });
  assert.equal(projFromSmf1.tracks.length, manyTracks.length);
  assert.ok(projFromSmf1.tracks.some((t) => t.instrument === "soundfont"));
});
