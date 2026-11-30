import test from "node:test";
import assert from "node:assert/strict";
import { filterBrowserItems } from "./filter-browser-items.js";

test("filterBrowserItems filters by tab (plural/singular/category) and query (name/category)", () => {
  const items = [
    { name: "Acid Bass", type: "preset", category: "Synth Preset" },
    { name: "Delay", type: "devices", category: "Audio FX" },
    { name: "song.wav", type: "files", category: "wav" },
    { name: "NoMeta" },
  ];
  assert.equal(filterBrowserItems(items).length, 4);
  assert.equal(filterBrowserItems(items, "", "presets").length, 1);
  assert.equal(filterBrowserItems(items, "", "preset").length, 1);
  assert.equal(filterBrowserItems(items, "", "audio fx").length, 1);
  assert.equal(filterBrowserItems(items, "delay", "all").length, 1);
  assert.equal(filterBrowserItems(items, "synth", "all").length, 1);
  assert.equal(filterBrowserItems(items, "nonexistent", "all").length, 0);
});
