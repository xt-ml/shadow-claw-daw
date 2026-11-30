import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { amplifyAudio } from "./amplify-audio.js";

test("amplifyAudio edge cases", () => {
  const ch = [makeSine(256, 440, 22050, 0.5)];

  amplifyAudio(ch);
});
