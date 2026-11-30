import test from "node:test";
import assert from "node:assert/strict";
import { FakeOfflineAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { scdaw } from "../shadow-claw-daw-engine/scdaw.js";
import { handleToolDispatch } from "./handle-tool-dispatch.js";
import { encodeWav } from "../shadow-claw-daw/encode-wav.js";
import { withGlobals } from "../../../test/helpers/engine-test-helpers.mjs";
import { createMockOpfs } from "../../../test/helpers/engine-test-helpers.mjs";

test("adapter: handleToolDispatch covers all scdaw_* tools, sub-actions, and error paths", async () => {
  await handleToolDispatch("scdaw_new_project", { title: "Adapter Test" });
  const status = await handleToolDispatch("scdaw_get_status");
  assert.ok(status.bpmRange);

  const projNormal = await handleToolDispatch("scdaw_get_project");
  assert.ok(projNormal.timebase);
  const projScore = await handleToolDispatch("scdaw_get_project", {
    view: "score",
  });
  assert.ok(projScore);

  await handleToolDispatch("scdaw_set_transport", { bpm: 125 });
  await handleToolDispatch("scdaw_play");
  await handleToolDispatch("scdaw_stop");
  await handleToolDispatch("scdaw_panic");
  assert.ok(await handleToolDispatch("scdaw_get_levels"));

  const added = await handleToolDispatch("scdaw_add_track", {
    kind: "synth",
    name: "Bass",
  });
  const trkId = added.trackId;
  await handleToolDispatch("scdaw_set_track", { trackId: trkId, volume: 0.75 });
  await handleToolDispatch("scdaw_write_notes", {
    trackId: trkId,
    notes: [{ position: 0, duration: 240, pitch: 48, velocity: 0.9 }],
  });
  await handleToolDispatch("scdaw_clear_notes", { trackId: trkId });
  await handleToolDispatch("scdaw_clear_project_notes");
  await handleToolDispatch("scdaw_set_instrument", {
    trackId: trkId,
    instrument: "synth",
  });
  await handleToolDispatch("scdaw_set_808", {
    trackId: trkId,
    glide: 0.1,
    decay: 0.6,
    drive: 0.3,
    tone: 0.5,
    harmonics: 0.2,
  });
  await handleToolDispatch("scdaw_configure_fx", {
    action: "add",
    trackId: trkId,
    fxType: "reverb",
  });
  await handleToolDispatch("scdaw_manage_fx", {
    action: "add",
    trackId: trkId,
    fxType: "delay",
  });
  await handleToolDispatch("scdaw_apply_groove", {
    trackId: trkId,
    template: "mpc_16th",
    amount: 0.5,
    timingTicks: 10,
    velocity: 0.1,
    seed: 42,
  });
  await handleToolDispatch("scdaw_set_automation", {
    trackId: trkId,
    param: "volume",
    points: [{ time: 0, value: 0.8 }],
  });
  await handleToolDispatch("scdaw_clear_automation", {
    trackId: trkId,
    param: "volume",
  });
  await handleToolDispatch("scdaw_set_track_send", {
    trackId: trkId,
    targetTrackId: trkId,
    level: 0,
  });
  await handleToolDispatch("scdaw_record_arm", { trackId: trkId, armed: true });
  await handleToolDispatch("scdaw_set_metronome", { enabled: false });
  await handleToolDispatch("scdaw_apply_preset", {
    trackId: trkId,
    preset: "clean-808",
  });

  // MIDI status, configure_midi (all actions + unknown), trigger_midi (all actions + unknown)
  assert.ok(await handleToolDispatch("scdaw_get_midi_status"));
  await handleToolDispatch("scdaw_configure_midi", { action: "init" });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "set_routing",
    trackId: trkId,
    channel: "omni",
  });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "set_learn",
    cc: 74,
    trackId: trkId,
    param: "cutoff",
  });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "remove_learn",
    cc: 74,
  });
  await handleToolDispatch("scdaw_configure_midi", { action: "clear_learn" });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "import_learn",
    mappings: [],
  });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "start_learn",
    trackId: trkId,
    param: "volume",
  });
  await handleToolDispatch("scdaw_configure_midi", { action: "cancel_learn" });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "apply_preset",
    preset: "smc-mixer",
  });
  await handleToolDispatch("scdaw_configure_midi", {
    action: "commit_captured",
    trackId: trkId,
  });
  await assert.rejects(
    () => handleToolDispatch("scdaw_configure_midi", { action: "bad" }),
    /Unknown scdaw_configure_midi/,
  );

  for (const action of [
    "note_on",
    "note_off",
    "sustain",
    "pitch_bend",
    "panic",
  ]) {
    const r = await handleToolDispatch("scdaw_trigger_midi", {
      action,
      trackId: trkId,
      pitch: 60,
      down: true,
      value: 0.25,
    });
    assert.equal(r.ok, true);
  }
  await assert.rejects(
    () => handleToolDispatch("scdaw_trigger_midi", { action: "bad" }),
    /Unknown scdaw_trigger_midi/,
  );

  // Export & import MIDI / project / audio
  const expMidi = await handleToolDispatch("scdaw_export_midi", {
    saveToOpfs: false,
    saveToWorkspace: false,
  });
  const midiB64 = Buffer.from(expMidi.buffer).toString("base64");
  await handleToolDispatch("scdaw_import_midi", { data: midiB64 });
  await handleToolDispatch("scdaw_import_midi", { data: expMidi.buffer });

  const expProj = await handleToolDispatch("scdaw_export_project", {
    saveToOpfs: false,
    saveToWorkspace: false,
  });
  await handleToolDispatch("scdaw_import_project", {
    content: expProj.content,
  });
  await handleToolDispatch("scdaw_import_project", {
    data: Buffer.from(expProj.content).toString("base64"),
  });
  await handleToolDispatch("scdaw_load_project", {
    project: JSON.parse(expProj.content),
  });

  // Audio clip tools: import_audio, add_audio_clip, set_audio_clip, edit_audio_clip (all actions), process_audio_clip, analyze_audio_clip
  const audioTrk = await handleToolDispatch("scdaw_add_track", {
    kind: "audio",
    name: "Audio",
  });
  const wavBytes = encodeWav([new Float32Array(2000).fill(0.3)], 8000, {
    bitDepth: 16,
  });
  const impAud = await handleToolDispatch("scdaw_import_audio", {
    trackId: audioTrk.trackId,
    name: "t.wav",
    data: `data:audio/wav;base64,${Buffer.from(wavBytes).toString("base64")}`,
    time: 0,
  });
  const clipId = impAud.clipId;
  await handleToolDispatch("scdaw_set_audio_clip", {
    trackId: audioTrk.trackId,
    clipId,
    patch: { gain: 0.9 },
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "set_fades",
    trackId: audioTrk.trackId,
    clipId,
    fadeIn: 0.01,
    fadeOut: 0.01,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "set_envelope",
    trackId: audioTrk.trackId,
    clipId,
    points: [{ time: 0, value: 1 }],
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "mute",
    trackId: audioTrk.trackId,
    clipId,
    muted: false,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "trim",
    trackId: audioTrk.trackId,
    clipId,
    duration: 2,
  });
  const dup = await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "duplicate",
    trackId: audioTrk.trackId,
    clipId,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "crossfade",
    trackId: audioTrk.trackId,
    clipIdA: clipId,
    clipIdB: dup.clipId,
    duration: 0.1,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "join",
    trackId: audioTrk.trackId,
    clipIds: [clipId, dup.clipId],
  });
  const joinedId = scdaw
    .getProject()
    .tracks.find((t) => t.id === audioTrk.trackId).audioClips[0].id;
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "split",
    trackId: audioTrk.trackId,
    clipId: joinedId,
    splitBeat: 0.25,
  });
  const firstClipId = scdaw
    .getProject()
    .tracks.find((t) => t.id === audioTrk.trackId).audioClips[0].id;
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "silence_range",
    trackId: audioTrk.trackId,
    clipId: firstClipId,
    startBeat: 0.05,
    endBeat: 0.15,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "split_at_silences",
    trackId: audioTrk.trackId,
    clipId: firstClipId,
  });
  await handleToolDispatch("scdaw_edit_audio_clip", {
    action: "remove",
    trackId: audioTrk.trackId,
    clipId: firstClipId,
  });
  await assert.rejects(
    () => handleToolDispatch("scdaw_edit_audio_clip", { action: "nope" }),
    /Unsupported scdaw_edit_audio_clip/,
  );

  const genClip = await handleToolDispatch("scdaw_process_audio_clip", {
    trackId: audioTrk.trackId,
    effect: "generate_tone",
    params: { durationSec: 0.2 },
  });
  await handleToolDispatch("scdaw_process_audio_clip", {
    trackId: audioTrk.trackId,
    clipId: genClip.clipId,
    effect: "reverse",
  });
  await handleToolDispatch("scdaw_analyze_audio_clip", {
    trackId: audioTrk.trackId,
    clipId: genClip.clipId,
    analysis: "stats",
  });

  // Labels (all actions + invalid)
  const lbl = await handleToolDispatch("scdaw_manage_labels", {
    action: "add",
    title: "Chorus",
    startBeat: 1,
    endBeat: 2,
  });
  await handleToolDispatch("scdaw_manage_labels", {
    action: "update",
    labelId: lbl.label.id,
    title: "Verse",
  });
  await handleToolDispatch("scdaw_manage_labels", { action: "list" });
  await handleToolDispatch("scdaw_manage_labels", {
    action: "split_at_labels",
    trackId: audioTrk.trackId,
  });
  await handleToolDispatch("scdaw_manage_labels", {
    action: "remove",
    labelId: lbl.label.id,
  });
  await handleToolDispatch("scdaw_manage_labels", { action: "clear" });
  await assert.rejects(
    () => handleToolDispatch("scdaw_manage_labels", { action: "bad" }),
    /Unsupported scdaw_manage_labels/,
  );

  // Composition, analysis, schema, sound design, render surface, undo, reset, remove_track, unknown tool
  await handleToolDispatch("scdaw_describe_arrangement");
  await handleToolDispatch("scdaw_analyze_mix");
  await handleToolDispatch("scdaw_list_schemas");
  await handleToolDispatch("scdaw_design_sound", {
    trackId: scdaw.getProject().tracks[0].id,
    prompt: "warm bass",
  });
  const surf1 = await handleToolDispatch("scdaw_render_surface", {
    element: "mixer",
  });
  assert.equal(
    surf1.element,
    "<shadow-claw-daw-mixer></shadow-claw-daw-mixer>",
  );
  const surfFallback = await handleToolDispatch("scdaw_render_surface", {
    element: "unknown",
  });
  assert.equal(
    surfFallback.element,
    "<shadow-claw-daw-workbench></shadow-claw-daw-workbench>",
  );
  await handleToolDispatch("scdaw_remove_track", { trackId: audioTrk.trackId });
  await handleToolDispatch("scdaw_undo");
  await handleToolDispatch("scdaw_reset", { scope: "project" });

  await assert.rejects(
    () => handleToolDispatch("scdaw_does_not_exist"),
    /Unknown scdaw tool/,
  );
});

test("adapter: handleToolDispatch remaining branches (OPFS load/import, bounce, stems, add_audio_clip, compose_song, Buffer base64 fallback)", async () => {
  const mockRoot = createMockOpfs();
  const origOffline = scdaw.options.offlineAudioContextClass;
  scdaw.options.offlineAudioContextClass = FakeOfflineAudioContext;

  try {
    await withGlobals(
      {
        navigator: { storage: { getDirectory: async () => mockRoot } },
      },
      async () => {
        await handleToolDispatch("scdaw_new_project", {
          title: "AdapterExtra",
        });
        await scdaw.saveProject({
          filename: "extra.json",
          conversationId: "br:main",
        });

        const loaded = await handleToolDispatch("scdaw_load_project", {
          filename: "extra.json",
        });
        assert.equal(loaded.ok, true);

        const imported = await handleToolDispatch("scdaw_import_project", {
          filename: "extra.json",
        });
        assert.equal(imported.ok, true);

        const bounced = await handleToolDispatch("scdaw_bounce", {
          sampleRate: 8000,
          tailSeconds: 0.05,
          saveToOpfs: false,
          saveToWorkspace: false,
        });
        assert.ok(bounced.bytes > 44);

        const aud = await handleToolDispatch("scdaw_add_track", {
          kind: "audio",
          name: "A",
        });
        const stems = await handleToolDispatch("scdaw_export_stems", {
          sampleRate: 8000,
          tailSeconds: 0.05,
          bundleZip: false,
          includeMaster: false,
          saveToOpfs: false,
          saveToWorkspace: false,
        });
        assert.ok(stems.stems.length > 0);

        const clip = await handleToolDispatch("scdaw_add_audio_clip", {
          trackId: aud.trackId,
          clip: { name: "C", sample: "k", time: 0, duration: 2 },
        });
        assert.ok(clip.clipId);

        const composed = await handleToolDispatch("scdaw_compose_song", {
          title: "Comp",
          bpm: 110,
          bars: 2,
        });
        assert.ok(composed);

        // Exercise Buffer.from base64 fallback when atob is undefined
        const expMidi = await handleToolDispatch("scdaw_export_midi", {
          saveToOpfs: false,
          saveToWorkspace: false,
        });
        const expProj = await handleToolDispatch("scdaw_export_project", {
          saveToOpfs: false,
          saveToWorkspace: false,
        });
        const wavBytes = encodeWav([new Float32Array(400).fill(0.2)], 8000, {
          bitDepth: 16,
        });
        await withGlobals({ atob: undefined }, async () => {
          await handleToolDispatch("scdaw_import_midi", {
            data: Buffer.from(expMidi.buffer).toString("base64"),
          });
          await handleToolDispatch("scdaw_import_project", {
            data: Buffer.from(expProj.content).toString("base64"),
          });
          await handleToolDispatch("scdaw_import_audio", {
            name: "no_atob.wav",
            data: Buffer.from(wavBytes).toString("base64"),
          });
        });
      },
    );
  } finally {
    scdaw.options.offlineAudioContextClass = origOffline;
  }
});
