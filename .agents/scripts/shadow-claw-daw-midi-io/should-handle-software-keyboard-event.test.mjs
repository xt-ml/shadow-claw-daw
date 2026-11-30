import test from "node:test";
import assert from "node:assert/strict";
import { shouldHandleSoftwareKeyboardEvent } from "./should-handle-software-keyboard-event.js";

test("shouldHandleSoftwareKeyboardEvent", () => {
  // shouldHandleSoftwareKeyboardEvent
  assert.equal(shouldHandleSoftwareKeyboardEvent(null), false);
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({ defaultPrevented: true }),
    false,
  );
  assert.equal(shouldHandleSoftwareKeyboardEvent({ isComposing: true }), false);
  assert.equal(shouldHandleSoftwareKeyboardEvent({ keyCode: 229 }), false);
  assert.equal(shouldHandleSoftwareKeyboardEvent({ ctrlKey: true }), false);
  assert.equal(shouldHandleSoftwareKeyboardEvent({ metaKey: true }), false);
  assert.equal(shouldHandleSoftwareKeyboardEvent({ altKey: true }), false);
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({
      composedPath: () => [null, { tagName: "input" }],
    }),
    false,
  );
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({ target: { tagName: "DIALOG" } }),
    false,
  );
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({
      target: { tagName: "DIV", isContentEditable: true },
    }),
    false,
  );
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({
      target: { tagName: "DIV", getAttribute: () => "plaintext-only" },
    }),
    false,
  );
  assert.equal(
    shouldHandleSoftwareKeyboardEvent({
      target: { tagName: "DIV", getAttribute: () => "false" },
    }),
    true,
  );
});
