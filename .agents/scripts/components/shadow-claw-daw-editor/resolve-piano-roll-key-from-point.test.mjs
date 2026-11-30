import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { withBrowserGlobals } from "../../../../test/helpers/browser-component-helpers.mjs";
import { resolvePianoRollKeyFromPoint } from "./resolve-piano-roll-key-from-point.js";

test("resolvePianoRollKeyFromPoint", async () => {
  assert.equal(resolvePianoRollKeyFromPoint(null, 10, 10), null);
  assert.equal(resolvePianoRollKeyFromPoint({}, NaN, 10), null);
  const kEl = createMockElement("div", { class: "pr-key", "data-pitch": "60" });
  const rootWithEl = { elementFromPoint: () => kEl, contains: () => true };
  assert.equal(resolvePianoRollKeyFromPoint(rootWithEl, 10, 10), kEl);
  assert.equal(
    resolvePianoRollKeyFromPoint(
      { elementFromPoint: () => kEl, contains: () => false },
      10,
      10,
    ),
    null,
  );
  assert.equal(
    resolvePianoRollKeyFromPoint(
      { elementFromPoint: () => createMockElement("div") },
      10,
      10,
    ),
    null,
  );

  await withBrowserGlobals(
    { document: { elementFromPoint: () => kEl } },
    () => {
      assert.equal(resolvePianoRollKeyFromPoint({}, 10, 10), kEl);
    },
  );
});
