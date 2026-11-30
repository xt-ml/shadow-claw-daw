import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { processAudioChannels } from "./process-audio-channels.js";
import { registerDspBackend } from "./register-dsp-backend.js";
import { unregisterDspBackend } from "./unregister-dsp-backend.js";

test("processAudioChannels edge cases", () => {
  const ch = [makeSine(256, 440, 22050, 0.5)];

  assert.equal(
    processAudioChannels(ch, "amplify", { gainDb: 3 }, 22050).channels.length,
    1,
  );
  assert.equal(
    processAudioChannels(ch, "fade_out", { durationSec: 0.01 }, 22050).channels
      .length,
    1,
  );
  assert.equal(
    processAudioChannels(ch, "change_speed", { rate: 1.5 }, 22050).channels
      .length,
    1,
  );
  assert.throws(() => processAudioChannels(ch, "unknown_op"));

  assert.throws(() => registerDspBackend("", () => {}));
  assert.throws(() => registerDspBackend("bad_fn", null));
  registerDspBackend("test_custom_op", (c) => ({ channels: c, meta: {} }));
  assert.equal(processAudioChannels(ch, "test_custom_op").channels.length, 1);
  unregisterDspBackend("test_custom_op");
});
