import test from "node:test";
import assert from "node:assert/strict";
import { createDspWorkerRunner } from "./create-dsp-worker-runner.js";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";

test("createDspWorkerRunner covers workerFactory, Global Worker, onmessage ok/fail, onerror, timeout, postMessage throw, terminate", async () => {
  const ch = [makeSine(128, 440, 44100, 0.5)];

  // 1) Factory throws -> fallback to pure JS
  const rThrow = createDspWorkerRunner({
    workerFactory: () => {
      throw new Error("no worker");
    },
  });
  assert.equal(rThrow.isActive(), false);
  const fbRes = await rThrow.process(ch, "invert", {}, 44100);
  assert.equal(fbRes.channels.length, 1);

  // 2) Mock worker: ok with non-Float32Array, !ok fallback, unknown id, missing msg, onerror, timeout, postMessage throw
  let mockWorker;
  const rMock = createDspWorkerRunner({
    timeoutMs: 100,
    workerFactory: () => {
      mockWorker = {
        terminated: false,
        postMessage(msg) {
          if (msg.effect === "throw_post") throw new Error("post fail");
          if (msg.effect === "ok_array") {
            mockWorker.onmessage({ data: null });
            mockWorker.onmessage({ data: { id: 9999, ok: true } });
            mockWorker.onmessage({
              data: { id: msg.id, ok: true, channels: [[0.1, 0.2]] },
            });
          } else if (msg.effect === "ok_no_channels") {
            mockWorker.onmessage({
              data: { id: msg.id, ok: true, channels: null },
            });
          } else if (msg.effect === "invert" && msg.params?.failWorker) {
            mockWorker.onmessage({ data: { id: msg.id, ok: false } });
          } else if (msg.effect === "bad_op_worker_fail") {
            mockWorker.onmessage({ data: { id: msg.id, ok: false } });
          } else if (msg.effect === "trigger_onerror") {
            mockWorker.onerror(new Error("worker crash"));
          } else if (msg.effect === "timeout_invert") {
            // never respond -> timeout triggers fallback
          }
        },
        terminate() {
          this.terminated = true;
          throw new Error("ignore terminate err");
        },
      };
      return mockWorker;
    },
  });
  assert.equal(rMock.isActive(), true);

  const resArr = await rMock.process([[0.1, 0.2]], "ok_array");
  assert.ok(resArr.channels[0] instanceof Float32Array);

  const resEmpty = await rMock.process(ch, "ok_no_channels");
  assert.deepEqual(resEmpty.channels, []);

  const resFailFallback = await rMock.process(ch, "invert", {
    failWorker: true,
  });
  assert.equal(resFailFallback.channels.length, 1);

  await assert.rejects(() => rMock.process(ch, "bad_op_worker_fail"));

  // onerror fallback (rejects on unknown op)
  await assert.rejects(() => rMock.process(ch, "trigger_onerror"));

  // onerror fallback (resolves on valid op)
  const origPost = mockWorker.postMessage;
  mockWorker.postMessage = () => mockWorker.onerror();
  const resOnErrOk = await rMock.process(ch, "invert");
  assert.equal(resOnErrOk.channels.length, 1);
  mockWorker.postMessage = origPost;

  // postMessage throws -> fallback rejects on unknown op
  await assert.rejects(() => rMock.process(ch, "throw_post"));

  // timeout -> fallback rejects on unknown op
  await assert.rejects(() => rMock.process(ch, "timeout_invert"));

  // timeout -> fallback resolves on valid op
  mockWorker.postMessage = () => {};
  const resTimeoutOk = await rMock.process(ch, "invert");
  assert.equal(resTimeoutOk.channels.length, 1);

  // Pending entry cleared by terminate()
  rMock.process(ch, "invert");
  rMock.terminate();
  assert.equal(rMock.isActive(), false);

  // 3) Global Worker constructor path
  const origWorker = globalThis.Worker;
  try {
    globalThis.Worker = class FakeWorker {
      constructor(url) {
        this.url = url;
      }
      postMessage() {}
      terminate() {}
    };
    const rGlobal = createDspWorkerRunner({});
    assert.equal(rGlobal.isActive(), true);
    rGlobal.terminate();
  } finally {
    globalThis.Worker = origWorker;
  }
});
