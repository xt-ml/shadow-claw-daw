import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { activeSoundfonts } from "../shadow-claw-daw-soundfont/active-soundfonts.js";
import { sampleCache } from "./sample-cache.js";
import { trigger808 } from "./trigger-808.js";
import { triggerCubed } from "./trigger-cubed.js";
import { triggerDrums } from "./trigger-drums.js";
import { triggerInstrumentVoice } from "./trigger-instrument-voice.js";
import { triggerKorpus } from "./trigger-korpus.js";
import { triggerNano } from "./trigger-nano.js";
import { triggerNeon } from "./trigger-neon.js";
import { triggerNoisePad } from "./trigger-noise-pad.js";
import { triggerPluck } from "./trigger-pluck.js";
import { triggerSoundfont } from "./trigger-soundfont.js";

describe("triggerInstrumentVoice", () => {
  it("covers trigger808, triggerNano, triggerDrums, triggerCubed, triggerKorpus, triggerNeon, triggerNoisePad, triggerPluck, triggerSoundfont, triggerInstrumentVoice", () => {
    const ctx = new FakeAudioContext();

    // trigger808: growl preset, glide=0, no createWaveShaper
    trigger808(ctx, ctx.destination, {}, 0, { preset: "growl", glide: 0 });
    const noWsCtx = new FakeAudioContext();
    noWsCtx.createWaveShaper = undefined;
    trigger808(noWsCtx, noWsCtx.destination, { pitch: 36 }, 0, {
      preset: "dist",
    });

    // triggerNano: with samplePreset + pitchEnv + pitchReleaseDrop + highpass + drive + monophonic, and fallback sine + monophonic
    triggerNano(ctx, ctx.destination, { pitch: 66, duration: 240 }, 0, {
      samplePreset: "dj-airhorn",
      pitchEnvAmount: 5,
      pitchReleaseDrop: -4,
      highpassCutoff: 120,
      drive: 0.4,
      monophonic: true,
    });
    triggerNano(ctx, ctx.destination, {}, 0, { monophonic: true });

    // triggerDrums: cached sample + soundfont kit fallback
    const fakeSample = ctx.createBuffer(1, 256, 44100);
    sampleCache.set(99, fakeSample);
    try {
      const hCached = triggerDrums(ctx, ctx.destination, { pitch: 99 }, 0);
      assert.ok(hCached);
    } finally {
      sampleCache.delete(99);
    }
    triggerDrums(ctx, ctx.destination, { pitch: 36 }, 0, 1, 0, {
      kit: "soundfont",
    });

    // triggerCubed, triggerKorpus, triggerNeon, triggerNoisePad, triggerPluck with empty notes/defaults
    triggerCubed(ctx, ctx.destination, {}, 0, { wave: "triangle" });
    triggerKorpus(ctx, ctx.destination, {}, 0, { decay: 0.4 });
    triggerNeon(ctx, ctx.destination, {}, 0, { preset: "brass" });
    triggerNeon(ctx, ctx.destination, { pitch: 60 }, 0, { preset: "bell" });
    triggerNoisePad(ctx, ctx.destination, {}, 0, {});
    triggerPluck(ctx, ctx.destination, {}, 0, { damping: 0.5 });

    // triggerInstrumentVoice: none, psg, default synth fallback
    assert.equal(
      triggerInstrumentVoice(
        ctx,
        ctx.destination,
        { trackInstrument: "none", note: {} },
        0,
      ),
      null,
    );
    assert.ok(
      triggerInstrumentVoice(
        ctx,
        ctx.destination,
        { trackInstrument: "psg", note: { pitch: 60 } },
        0,
      ),
    );
    assert.ok(
      triggerInstrumentVoice(ctx, ctx.destination, { note: { pitch: 60 } }, 0),
    );

    // triggerSoundfont fallback oscillator for all GM program ranges
    const savedGm = activeSoundfonts.get("gm");
    const savedDef = activeSoundfonts.get("default");
    try {
      activeSoundfonts.set("gm", { presets: [], samples: [] });
      activeSoundfonts.set("default", { presets: [], samples: [] });
      for (const program of [0, 26, 34, 42, 58, 90]) {
        const hSf = triggerSoundfont(ctx, ctx.destination, {}, 0, { program });
        assert.ok(hSf);
      }
    } finally {
      if (savedGm !== undefined) activeSoundfonts.set("gm", savedGm);
      else activeSoundfonts.delete("gm");
      if (savedDef !== undefined) activeSoundfonts.set("default", savedDef);
      else activeSoundfonts.delete("default");
    }
  });
});
