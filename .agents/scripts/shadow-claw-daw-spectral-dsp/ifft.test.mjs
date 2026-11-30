import test from "node:test";
import assert from "node:assert/strict";
import { ifft } from "./ifft.js";

test("ifft edge cases", () => {
  ifft(new Float32Array(8), new Float32Array(8));
});
