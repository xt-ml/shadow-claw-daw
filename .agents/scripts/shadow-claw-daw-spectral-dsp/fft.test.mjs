import test from "node:test";
import assert from "node:assert/strict";
import { fft } from "./fft.js";

test("fft edge cases", () => {
  fft(new Float32Array(8), new Float32Array(8));
});
