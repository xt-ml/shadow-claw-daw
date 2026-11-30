import test from "node:test";
import assert from "node:assert/strict";
import { createMockElement } from "../../../../test/helpers/mock-dom.mjs";
import { setupWorkbenchFullscreen } from "./setup-workbench-fullscreen.js";

test("setupWorkbenchFullscreen", () => {
  const wbEl = createMockElement("div");
  const fsBtn = createMockElement("button");
  const pageEl = createMockElement("div");
  const fsStates = [];
  const ctrl = setupWorkbenchFullscreen({
    workbenchEl: wbEl,
    fullscreenBtn: fsBtn,
    pageEl,
    windowObj: null,
    documentObj: null,
    onStateChange: (a) => fsStates.push(a),
  });
  ctrl.toggle(true);
  ctrl.toggle(false);
  ctrl.dispose();
});
