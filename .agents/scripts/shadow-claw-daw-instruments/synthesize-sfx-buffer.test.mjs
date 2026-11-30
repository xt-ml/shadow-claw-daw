import test from "node:test";
import assert from "node:assert/strict";
import { synthesizeSfxBuffer } from "./synthesize-sfx-buffer.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("synthesizeSfxBuffer covers all presets and default durations", () => {
  const ctx = new FakeAudioContext({ sampleRate: 8000 });
  for (const preset of [
    "dj-airhorn",
    "reggae-siren",
    "sub-drop",
    "laser-zap",
    "white-noise-riser",
  ]) {
    const b1 = synthesizeSfxBuffer(ctx, preset, { force: true });
    const b2 = synthesizeSfxBuffer(ctx, preset);
    assert.equal(b1, b2);
  }
  const ctxNoSr = new FakeAudioContext();
  ctxNoSr.sampleRate = 0;
  const bDef = synthesizeSfxBuffer(ctxNoSr, "", { force: true });
  assert.ok(bDef.length > 0);
});
