import test from "node:test";
import assert from "node:assert/strict";
import { shouldPromptRecordOptions } from "./should-prompt-record-options.js";

test("shouldPromptRecordOptions", () => {
  assert.equal(shouldPromptRecordOptions({ targetTrack: null }), false);
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: { kind: "synth", audioClips: [{}] },
    }),
    false,
  );
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: { kind: "audio", audioClips: [] },
    }),
    false,
  );
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: { kind: "audio", audioClips: [{}] },
      currentBeat: 2,
    }),
    true,
  );
  assert.equal(
    shouldPromptRecordOptions({
      targetTrack: { kind: "audio", audioClips: [{ time: 4, duration: 2 }] },
      currentBeat: 0,
    }),
    false,
  );
});
