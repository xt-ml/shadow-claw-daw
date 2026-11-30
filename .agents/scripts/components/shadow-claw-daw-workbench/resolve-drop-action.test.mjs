import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { resolveDropAction } from "./resolve-drop-action.js";

test("resolveDropAction", () => {
  assert.deepEqual(resolveDropAction(), { action: "none" });
  assert.deepEqual(
    resolveDropAction({
      plugin: { kind: "instrument", type: "synth" },
      targetTrackId: "t1",
    }),
    {
      action: "load_instrument",
      trackId: "t1",
      instrument: "synth",
    },
  );
  assert.deepEqual(
    resolveDropAction({ plugin: { kind: "instrument", id: "drums" } }),
    {
      action: "load_instrument",
      trackId: null,
      instrument: "drums",
    },
  );
  assert.deepEqual(
    resolveDropAction({
      plugin: { kind: "preset", name: "WarmPad" },
      targetTrackId: "t1",
    }),
    {
      action: "apply_preset",
      trackId: "t1",
      preset: "WarmPad",
    },
  );
  assert.deepEqual(
    resolveDropAction({ plugin: { kind: "audio_fx", id: "reverb" } }).action,
    "add_fx",
  );
  assert.deepEqual(
    resolveDropAction({ plugin: { kind: "midi_fx", id: "arp" } }).action,
    "add_fx",
  );
  assert.deepEqual(
    resolveDropAction({ plugin: { kind: "fx", id: "delay" } }).action,
    "add_fx",
  );
  assert.deepEqual(
    resolveDropAction({ plugin: { kind: "other", id: "x" } }).action,
    "apply_plugin",
  );

  assert.deepEqual(resolveDropAction({ file: { name: "song.dawproject" } }), {
    action: "import_session",
    format: "dawproject",
  });
  assert.deepEqual(resolveDropAction({ file: { name: "song.scdaw.json" } }), {
    action: "import_session",
    format: "scdaw-json",
  });
  assert.deepEqual(resolveDropAction({ file: { name: "song.json" } }), {
    action: "import_session",
    format: "scdaw-json",
  });
  assert.deepEqual(
    resolveDropAction({ file: { name: "beat.mid" }, targetTrackId: "t1" }),
    {
      action: "import_track_midi",
      trackId: "t1",
      format: "midi",
    },
  );
  assert.deepEqual(resolveDropAction({ file: { name: "beat.midi" } }), {
    action: "import_session",
    format: "midi",
  });
  assert.deepEqual(
    resolveDropAction({ file: { name: "vox.wav" }, targetTrackId: "t2" }),
    {
      action: "import_track_audio",
      trackId: "t2",
      format: "wav",
    },
  );
  assert.deepEqual(resolveDropAction({ file: { name: "vox.mp3" } }), {
    action: "import_track_audio",
    trackId: null,
    format: "wav",
  });
  assert.deepEqual(resolveDropAction({ file: { name: "readme.txt" } }), {
    action: "import_session",
    format: "unknown",
  });
});
