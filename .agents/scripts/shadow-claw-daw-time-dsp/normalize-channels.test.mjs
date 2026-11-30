import test from "node:test";
import assert from "node:assert/strict";
import { normalizeChannels as normalizeTimeChannels } from "./normalize-channels.js";

test("normalizeTimeChannels edge cases", () => {
  assert.throws(() => normalizeTimeChannels([]));
  assert.equal(normalizeTimeChannels([new Float32Array(4)]).length, 1);
});
