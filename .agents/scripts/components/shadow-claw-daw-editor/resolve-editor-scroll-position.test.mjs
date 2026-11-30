import test from "node:test";
import assert from "node:assert/strict";
import { resolveEditorScrollPosition } from "./resolve-editor-scroll-position.js";

test("resolveEditorScrollPosition", () => {
  assert.equal(resolveEditorScrollPosition({ currentScrollTop: 120 }), 120);
  assert.ok(
    resolveEditorScrollPosition({ notes: [{ pitch: 60 }, { pitch: 72 }] }) >= 0,
  );
  assert.ok(resolveEditorScrollPosition({ notes: null }) >= 0);
});
