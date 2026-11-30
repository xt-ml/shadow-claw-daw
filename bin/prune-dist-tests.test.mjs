import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pruneDistTests } from "./prune-dist-tests.mjs";

test("pruneDistTests handles non-existent directory cleanly", () => {
  const missingDir = join(tmpdir(), `scdaw-prune-missing-${Date.now()}`);
  assert.deepEqual(pruneDistTests(missingDir), []);
});

test("pruneDistTests recursively deletes .test.mjs and pre-compressed copies while preserving runtime files", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "scdaw-prune-test-"));
  try {
    const nestedDir = join(tempDir, ".agents", "scripts", "sub");
    mkdirSync(nestedDir, { recursive: true });

    const keepFile = join(nestedDir, "module.js");
    const keepBr = join(nestedDir, "module.js.br");
    const testFile = join(nestedDir, "module.test.mjs");
    const testBr = join(nestedDir, "module.test.mjs.br");
    const testGz = join(nestedDir, "module.test.mjs.gz");
    const rootTest = join(tempDir, "root.test.mjs");

    writeFileSync(keepFile, "export const ok = true;\n");
    writeFileSync(keepBr, "compressed");
    writeFileSync(testFile, "test");
    writeFileSync(testBr, "br");
    writeFileSync(testGz, "gz");
    writeFileSync(rootTest, "root test");

    const removed = pruneDistTests(tempDir);
    assert.equal(removed.length, 4);
    assert.equal(existsSync(keepFile), true);
    assert.equal(existsSync(keepBr), true);
    assert.equal(existsSync(testFile), false);
    assert.equal(existsSync(testBr), false);
    assert.equal(existsSync(testGz), false);
    assert.equal(existsSync(rootTest), false);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
