import test from "node:test";
import assert from "node:assert/strict";
import { makeSine } from "../../../test/helpers/make-sine-samples.mjs";
import { bakeClipGainAndFades } from "./bake-clip-gain-and-fades.js";

test("bakeClipGainAndFades edge cases", () => {
  const ch = [makeSine(256, 440, 22050, 0.5)];

  bakeClipGainAndFades(ch, {});
});
