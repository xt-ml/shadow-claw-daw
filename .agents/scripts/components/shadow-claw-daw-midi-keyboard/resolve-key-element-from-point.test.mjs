import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { resolveKeyElementFromPoint } from "./resolve-key-element-from-point.js";

test("resolveKeyElementFromPoint", () => {
  assert.equal(resolveKeyElementFromPoint(null, 0, 0), null);
  assert.equal(resolveKeyElementFromPoint({}, NaN, 0), null);
  const pk = createMockElement("button", {
    class: "piano-key",
    "data-pitch": "60",
  });
  assert.equal(
    resolveKeyElementFromPoint(
      { elementFromPoint: () => pk, contains: () => true },
      5,
      5,
    ),
    pk,
  );
  assert.equal(
    resolveKeyElementFromPoint(
      { elementFromPoint: () => pk, contains: () => false },
      5,
      5,
    ),
    null,
  );
});
