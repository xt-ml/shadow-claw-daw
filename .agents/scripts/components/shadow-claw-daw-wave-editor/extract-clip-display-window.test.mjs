import test from "node:test";
import assert from "node:assert/strict";
import { extractClipDisplayWindow } from "./extract-clip-display-window.js";
import { makeSine } from "../../../../test/helpers/studio-helpers.mjs";
import { makeFakeAudioBuffer } from "../../../../test/helpers/studio-helpers.mjs";

test("extractClipDisplayWindow", () => {
  const noBuf = extractClipDisplayWindow(
    null,
    { offset: 0.1, duration: 2 },
    120,
  );
  assert.deepEqual(noBuf.channels, []);
  assert.equal(noBuf.durationSec, 1);

  const noClip = extractClipDisplayWindow(null, null, 0);
  assert.equal(noClip.durationSec, 1);

  const ch0 = makeSine(220, 8000, 1.0);
  const stereoBuf = makeFakeAudioBuffer([ch0, null], 8000);
  const win = extractClipDisplayWindow(
    stereoBuf,
    { offset: 0.25, duration: 1 }, // 0.5s at 120bpm
    120,
  );
  assert.equal(win.channels.length, 2);
  assert.equal(win.channels[0].length, 4000);
  assert.equal(win.channels[1].length, 0);

  // Fallback sampleRate, numberOfChannels, length, offset=0, duration=0
  const fallbackBuf = {
    sampleRate: 0,
    numberOfChannels: 0,
    length: 0,
    getChannelData: () => ch0,
  };
  const winFallback = extractClipDisplayWindow(
    fallbackBuf,
    { offset: 0, duration: 0 },
    120,
  );
  assert.equal(winFallback.sampleRate, 44100);
  assert.equal(winFallback.channels.length, 1);

  const emptyChBuf = {
    sampleRate: 44100,
    numberOfChannels: 1,
    length: 0,
    getChannelData: () => null,
  };
  const winEmptyCh = extractClipDisplayWindow(
    emptyChBuf,
    { offset: 0, duration: 2 },
    120,
  );
  assert.equal(winEmptyCh.channels[0].length, 0);
});
