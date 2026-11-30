import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { normalizeChannels as normalizeAudioChannels } from "./normalize-channels.js";

test("normalizeAudioChannels edge cases", () => {
  const ch = [makeSine(256, 440, 22050, 0.5)];

  assert.equal(normalizeAudioChannels([]).length, 1);
  assert.equal(normalizeAudioChannels([ch[0]]).length, 1);
});
