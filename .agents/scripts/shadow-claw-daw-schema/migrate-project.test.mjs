import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateProject } from "./migrate-project.js";
import { serializeProject } from "../shadow-claw-daw/serialize-project.js";
import { deserializeProject } from "../shadow-claw-daw/deserialize-project.js";

test("migrateProject & serialize/deserializeProject: v1 to v2 upgrade and round-trip", () => {
  const v1Project = {
    version: 1,
    name: "Legacy V1 Beat",
    bpm: 124,
    signature: [4, 4],
    lengthBars: 1,
    master: { volume: 0.8 },
    tracks: [
      {
        id: "trk_drums",
        name: "Drums",
        kind: "drums",
        volume: 0.85,
        pan: 0,
        notes: [{ position: 0, duration: 240, pitch: 36, velocity: 1.0 }],
      },
    ],
  };

  const migrated = migrateProject(v1Project);
  assert.equal(migrated.version, 2);
  assert.ok(migrated.meta);
  assert.equal(migrated.meta.title, "Legacy V1 Beat");
  assert.equal(migrated.tracks[0].channelRole, "regular");
  assert.ok(Array.isArray(migrated.tracks[0].fx));
  assert.ok(Array.isArray(migrated.tracks[0].midiFx));

  const serialized = serializeProject(migrated);
  assert.equal(typeof serialized, "string");
  const deserialized = deserializeProject(serialized);
  assert.equal(deserialized.name, "Legacy V1 Beat");
  assert.equal(deserialized.bpm, 124);
  assert.equal(deserialized.tracks.length, 1);
});
