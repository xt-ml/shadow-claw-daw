import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

test("shadow-claw-daw-browser: search input updates item-list in-place without full re-render", async () => {
  const src = await fs.readFile(
    new URL("./shadow-claw-daw-browser.js", import.meta.url),
    "utf8",
  );
  const inputHandler = src.match(
    /searchInput\.addEventListener\("input",[\s\S]*?\}\);/,
  );
  assert.ok(inputHandler, "Expected searchInput input listener");
  assert.match(inputHandler[0], /_updateList\(\)/);
  assert.doesNotMatch(inputHandler[0], /this\.render\(\)/);
});
