import test from "node:test";
import assert from "node:assert/strict";
import { measureLufs } from "./measure-lufs.js";

test("measureLufs edge cases", () => {
  measureLufs([new Float32Array(0)], 44100);
});
