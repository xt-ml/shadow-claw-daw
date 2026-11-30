#!/usr/bin/env node

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const TEST_ARTIFACT_PATTERN = /\.test\.mjs(?:\.(?:br|gz))?$/;

/**
 * Recursively removes colocated `*.test.mjs` files (and `.br`/`.gz` copies)
 * from a built public directory.
 *
 * @param {string} targetDir - Directory to prune
 * @returns {string[]} Paths removed
 */
export function pruneDistTests(targetDir) {
  const rootDir = resolve(targetDir);
  if (!existsSync(rootDir)) {
    return [];
  }

  /** @type {string[]} */
  const removed = [];

  /**
   * @param {string} currentDir
   */
  function walk(currentDir) {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (TEST_ARTIFACT_PATTERN.test(entry.name)) {
        rmSync(fullPath, { force: true });
        removed.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return removed;
}

const isMain =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const targetDir = process.argv[2] || "dist/public";
  const removed = pruneDistTests(targetDir);
  if (removed.length > 0) {
    console.log(`Pruned ${removed.length} test artifacts from ${targetDir}.`);
  }
}
