import test from "node:test";
import assert from "node:assert/strict";
import { AudioRecorder } from "./shadow-claw-daw-recorder.js";
import { withGlobals } from "../../../test/helpers/engine-test-helpers.mjs";
import { FakeScriptProcessorAudioContext } from "../../../test/helpers/engine-test-helpers.mjs";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("recorder: AudioRecorder full lifecycle, getUserMedia, ScriptProcessor, error and idle paths", async () => {
  const recIdle = new AudioRecorder();
  assert.equal(recIdle.isRecording(), false);
  recIdle.recordChunk([0.1, 0.2]); // ignored while not recording
  const idleStop = await recIdle.stop();
  assert.equal(idleStop.durationSec, 0);
  assert.equal(idleStop.buffer.byteLength, 0);
  assert.equal(idleStop.blob, null);

  // Without navigator.mediaDevices -> throws
  await withGlobals({ navigator: {} }, async () => {
    await assert.rejects(
      () => recIdle.start(),
      /getUserMedia is not supported/,
    );
  });

  // With getUserMedia + global AudioContext + ScriptProcessor
  let trackStopped = false;
  const fakeStream = {
    getAudioTracks: () => [
      {
        stop: () => {
          trackStopped = true;
        },
      },
    ],
  };
  let createdCtx = null;
  class TrackedCtx extends FakeScriptProcessorAudioContext {
    constructor(opts) {
      super(opts);
      createdCtx = this;
    }
  }

  await withGlobals(
    {
      AudioContext: TrackedCtx,
      navigator: {
        mediaDevices: {
          getUserMedia: async () => fakeStream,
        },
      },
    },
    async () => {
      const rec = new AudioRecorder({ sampleRate: 16000 });
      await rec.start();
      assert.equal(rec.isRecording(), true);
      await assert.rejects(() => rec.start(), /already recording/);

      // Trigger ScriptProcessor onaudioprocess
      const proc = createdCtx.processors[0];
      assert.ok(proc && typeof proc.onaudioprocess === "function");
      proc.onaudioprocess({
        inputBuffer: {
          getChannelData: () => new Float32Array([0.25, -0.25, 0.5, -0.5]),
        },
      });

      // Also test onaudioprocess guard when _recording is false
      rec._recording = false;
      proc.onaudioprocess({
        inputBuffer: { getChannelData: () => new Float32Array([0.9]) },
      });
      rec._recording = true;

      const res = await rec.stop();
      assert.equal(trackStopped, true);
      assert.equal(rec.isRecording(), false);
      assert.equal(res.pcm.length, 4);
      assert.ok(res.buffer.byteLength > 44);
      assert.ok(res.blob instanceof Blob);
      assert.equal(res.sampleRate, 16000);
    },
  );
});

test("recorder: captures an injected AudioNode without requesting microphone access", async () => {
  const ctx = new FakeScriptProcessorAudioContext();
  const input = new FakeAudioContext().createGain();
  let disconnected = false;
  input.disconnect = () => {
    disconnected = true;
  };
  let requestedMedia = false;
  const rec = new AudioRecorder({
    audioContext: ctx,
    audioInputNode: input,
    sampleRate: 16000,
  });

  await withGlobals(
    {
      navigator: {
        mediaDevices: {
          getUserMedia: async () => {
            requestedMedia = true;
            throw new Error("unexpected microphone request");
          },
        },
      },
    },
    async () => {
      await rec.start();
      ctx.processors[0].onaudioprocess({
        inputBuffer: {
          getChannelData: () => new Float32Array([0.5, -0.5]),
        },
      });
      const result = await rec.stop();
      assert.equal(requestedMedia, false);
      assert.deepEqual(Array.from(result.pcm), [0.5, -0.5]);
      assert.equal(disconnected, false);
    },
  );
});
