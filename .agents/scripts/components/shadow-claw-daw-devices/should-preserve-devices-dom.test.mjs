import test from "node:test";
import assert from "node:assert/strict";
import { shouldPreserveDevicesDom } from "./should-preserve-devices-dom.js";

test("shouldPreserveDevicesDom covers every true and false condition", () => {
  assert.equal(shouldPreserveDevicesDom(), false);
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: false,
      renderedTrackId: "t1",
      targetTrackId: "t1",
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: null,
      targetTrackId: "t1",
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t2",
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: null,
      targetChain: [],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [{ role: "instrument", type: "synth" }],
      targetChain: [],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [null],
      targetChain: [{ role: "instrument", type: "synth" }],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [{ role: "instrument", type: "synth" }],
      targetChain: [{ role: "audio-fx", type: "synth" }],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [{ role: "instrument", type: "synth" }],
      targetChain: [{ role: "instrument", type: "808" }],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [{ role: "audio-fx", type: "delay", params: { id: "a" } }],
      targetChain: [{ role: "audio-fx", type: "delay", params: { id: "b" } }],
    }),
    false,
  );
  assert.equal(
    shouldPreserveDevicesDom({
      hasContainer: true,
      renderedTrackId: "t1",
      targetTrackId: "t1",
      renderedChain: [{ role: "audio-fx", type: "delay", params: { id: "a" } }],
      targetChain: [{ role: "audio-fx", type: "delay", params: { id: "a" } }],
    }),
    true,
  );
});
