import test from "node:test";
import assert from "node:assert/strict";
import { encodeMidiFile } from "./encode-midi-file.js";

test("covers fallback fields, signatureMap/tempoMap edge cases, and format 0/1 velocity defaults", () => {
  // Minimal project with no bpm, name, title, tracks, signature
  const minBytes = encodeMidiFile({});
  assert.ok(minBytes instanceof Uint8Array && minBytes.length > 0);

  // Format 1 with title fallback, signatureMap missing signature/num/den, tempoMap missing bpm/pulse,
  // track without name, note with undefined velocity
  const f1Bytes = encodeMidiFile(
    {
      title: "Title Fallback",
      bpm: 0,
      signatureMap: [
        { pulse: 0, signature: null },
        { pulse: 960, signature: [0, 0] },
        { pulse: 1920, signature: [6, 8] },
      ],
      tempoMap: [
        { pulse: 0, bpm: 0 },
        { pulse: 960, bpm: 135 },
      ],
      tracks: [
        {
          id: "t1",
          name: "",
          kind: "synth",
          notes: [
            { position: 0, duration: 480, pitch: 60, velocity: undefined },
          ],
        },
      ],
    },
    {
      format: 1,
      division: 0,
      loops: false,
      bakeMidiFx: false,
      bakeSwing: false,
    },
  );
  assert.ok(f1Bytes instanceof Uint8Array && f1Bytes.length > 0);

  // Format 0 with undefined velocity and drum track
  const f0Bytes = encodeMidiFile(
    {
      name: "",
      bpm: 110,
      signature: [3, 4],
      tracks: [
        {
          id: "drums",
          type: "drums",
          notes: [
            { position: 0, duration: 240, pitch: 36, velocity: undefined },
          ],
        },
        {
          id: "lead",
          kind: "synth",
          notes: [
            { position: 0, duration: 480, pitch: 64, velocity: 100 },
            { position: 480, duration: 480, pitch: 67, velocity: 0.7 },
          ],
        },
      ],
    },
    { format: 0, loops: false, bakeMidiFx: false, bakeSwing: false },
  );
  assert.ok(f0Bytes instanceof Uint8Array && f0Bytes.length > 0);
});
