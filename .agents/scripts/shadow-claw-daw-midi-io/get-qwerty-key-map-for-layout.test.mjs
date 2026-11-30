import test from "node:test";
import assert from "node:assert/strict";
import { getQwertyKeyMapForLayout } from "./get-qwerty-key-map-for-layout.js";

test("getQwertyKeyMapForLayout", () => {
  const abletonMap = getQwertyKeyMapForLayout("ableton");
  const twoOctMap = getQwertyKeyMapForLayout("two-octave");
  const fallbackMap = getQwertyKeyMapForLayout("unknown-layout");
  assert.ok(abletonMap.size > 0);
  assert.ok(twoOctMap.size > abletonMap.size);
  assert.equal(fallbackMap.size, abletonMap.size);
});
