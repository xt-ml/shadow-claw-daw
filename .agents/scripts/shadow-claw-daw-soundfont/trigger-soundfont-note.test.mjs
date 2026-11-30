import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { activeSoundfonts } from "./active-soundfonts.js";
import { ensureBundledSoundfontLoaded } from "./ensure-bundled-soundfont-loaded.js";
import { triggerDrumSoundfont } from "./trigger-drum-soundfont.js";
import { triggerSoundfontNote } from "./trigger-soundfont-note.js";

describe("triggerSoundfontNote & triggerDrumSoundfont", () => {
  it("triggers short, long, and drum soundfont notes with pan", () => {
    const ctx = new FakeAudioContext();
    const sf = ensureBundledSoundfontLoaded("gm");
    assert.ok(sf);
    assert.equal(ensureBundledSoundfontLoaded("gm"), sf);

    // triggerSoundfontNote with short duration (<= attackEnd), medium, long, and pan
    const hShort = triggerSoundfontNote(
      ctx,
      ctx.destination,
      { pitch: 60, duration: 10 },
      0,
      { instrument: "piano" },
      240,
      1,
      0.3,
    );
    hShort?.stop();
    const hLong = triggerSoundfontNote(
      ctx,
      ctx.destination,
      { pitch: 60, duration: 9600 },
      0,
      { program: 0 },
      60,
      1,
      -0.4,
    );
    hLong?.stop();

    // triggerDrumSoundfont with pan
    const hDrum = triggerDrumSoundfont(
      ctx,
      ctx.destination,
      { pitch: 36 },
      0,
      1,
      0.5,
    );
    hDrum?.stop();
  });

  it("handles missing regions, missing samples, missing createBuffer, and throwing stop", () => {
    const shortSample = {
      pcm: makeSine(64, 440, 22050, 0.5),
      sampleRate: 22050,
      loopStart: 0,
      loopEnd: 0,
    };
    const shortRegion = {
      sampleIndex: 0,
      rootKey: 69,
      loopMode: 0,
      attack: 0.001,
      decay: 0.005,
      sustain: 0.5,
      release: 0.005,
      pan: 0,
      keyMin: 0,
      keyMax: 127,
      velMin: 0,
      velMax: 127,
    };

    const ctx = new FakeAudioContext();
    const savedGm = activeSoundfonts.get("gm");
    const savedDef = activeSoundfonts.get("default");
    const savedDrums = activeSoundfonts.get("drums");
    try {
      // Missing region
      activeSoundfonts.set("gm", { presets: [[]], samples: [] });
      activeSoundfonts.set("default", { presets: [[]], samples: [] });
      assert.equal(triggerSoundfontNote(ctx, ctx.destination, {}, 0), null);

      // Missing sample
      activeSoundfonts.set("gm", { presets: [[shortRegion]], samples: [] });
      assert.equal(triggerSoundfontNote(ctx, ctx.destination, {}, 0), null);

      // Missing createBuffer
      activeSoundfonts.set("gm", {
        presets: [[shortRegion]],
        samples: [shortSample],
      });
      const noBufCtx = new FakeAudioContext();
      noBufCtx.createBuffer = undefined;
      assert.equal(
        triggerSoundfontNote(noBufCtx, noBufCtx.destination, {}, 0),
        null,
      );

      // Attack > durationSec (releaseStart <= attackEnd) + src.stop throws
      const longAtkRegion = {
        ...shortRegion,
        attack: 1.0,
        decay: 0.01,
        release: 0.01,
      };
      activeSoundfonts.set("gm", {
        presets: [[longAtkRegion]],
        samples: [shortSample],
      });
      const throwStopCtx = new FakeAudioContext();
      const origBS = throwStopCtx.createBufferSource.bind(throwStopCtx);
      throwStopCtx.createBufferSource = () => {
        const s = origBS();
        s.stop = () => {
          throw new Error("stop err");
        };
        return s;
      };
      triggerSoundfontNote(
        throwStopCtx,
        throwStopCtx.destination,
        { pitch: 60, duration: 60 },
        0,
        {},
        120,
        1,
        0,
      );

      // triggerDrumSoundfont missing region, missing sample, missing createBuffer, throwing stop
      activeSoundfonts.set("drums", { presets: [[]], samples: [] });
      assert.equal(triggerDrumSoundfont(ctx, ctx.destination, {}, 0), null);
      activeSoundfonts.set("drums", { presets: [[shortRegion]], samples: [] });
      assert.equal(triggerDrumSoundfont(ctx, ctx.destination, {}, 0), null);
      activeSoundfonts.set("drums", {
        presets: [[shortRegion]],
        samples: [shortSample],
      });
      assert.equal(
        triggerDrumSoundfont(noBufCtx, noBufCtx.destination, {}, 0),
        null,
      );
      triggerDrumSoundfont(throwStopCtx, throwStopCtx.destination, {}, 0);
    } finally {
      if (savedGm !== undefined) activeSoundfonts.set("gm", savedGm);
      else activeSoundfonts.delete("gm");
      if (savedDef !== undefined) activeSoundfonts.set("default", savedDef);
      else activeSoundfonts.delete("default");
      if (savedDrums !== undefined) activeSoundfonts.set("drums", savedDrums);
      else activeSoundfonts.delete("drums");
    }
  });
});
