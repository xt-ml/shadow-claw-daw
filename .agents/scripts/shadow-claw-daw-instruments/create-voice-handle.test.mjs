import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";
import { chokePreviousMonoVoice } from "./choke-previous-mono-voice.js";
import { createNoiseBuffer } from "./create-noise-buffer.js";
import { createVoiceHandle } from "./create-voice-handle.js";
import { getPulseWave } from "./get-pulse-wave.js";
import { registerMonoVoice } from "./register-mono-voice.js";

describe("createVoiceHandle", () => {
  it("covers _rescheduleCleanup, release, setPitchBend, throwing disconnect/stop, and voice helpers", () => {
    const ctx = new FakeAudioContext();
    const badNode = {
      disconnect() {
        throw new Error("disc err");
      },
    };
    const badSrc = {
      stop() {
        throw new Error("stop err");
      },
    };
    const h = createVoiceHandle([badNode], [badSrc], 0.1, ctx);
    let ended = false;
    h.onended = () => {
      ended = true;
    };
    h._rescheduleCleanup(50);
    h.setPitchBend(2, 0);
    h.release(0);
    assert.equal(ended, true);
    // Double release / disconnect is safe
    h.disconnect();

    // Mono voice helpers with missing dest
    chokePreviousMonoVoice(null, 0);
    registerMonoVoice(null, h);
    const noiseBuf = createNoiseBuffer(ctx, 0.1);
    assert.ok(noiseBuf.length > 0);
    const pw = getPulseWave(ctx, 0.25);
    assert.ok(pw);
  });
});
