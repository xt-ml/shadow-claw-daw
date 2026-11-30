import test from "node:test";
import assert from "node:assert/strict";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { formatTelemetryStatus } from "./format-telemetry-status.js";

test("shadow-claw-daw-status-bar: formats audio telemetry, project summary, and bounce status", () => {
  const status = formatTelemetryStatus(
    { audio: "running", lastBounce: { durationSec: 4.0, peakDb: -1.2 } },
    { name: "Techno Groove", bpm: 130, tracks: [1, 2, 3] },
  );
  assert.equal(status.audioText, "Audio: running");
  assert.equal(status.audioStatus, "running");
  assert.equal(status.projectSummary, "Techno Groove · 130 BPM · 3 Tracks");
  assert.equal(status.bounceSummary, "Bounce: 4.0s (-1.2 dB)");
});

test("Performance: shadow-claw-daw-status-bar._sync() and shadow-claw-daw-timeline._updatePlayhead() never call scdaw.getProject()", async () => {
  const { scdaw } = await import("../../shadow-claw-daw-engine/scdaw.js");
  const { ShadowClawDawStatusBar } =
    await import("./shadow-claw-daw-status-bar.js");
  const { ShadowClawDawTimeline } =
    await import("../shadow-claw-daw-timeline/shadow-claw-daw-timeline.js");

  await scdaw.resetProject({ template: "basic-beat" });

  const statusbar = new ShadowClawDawStatusBar();
  statusbar.shadowRoot = {
    innerHTML: "",
    getElementById: () => ({ textContent: "", style: {} }),
  };

  const timeline = new ShadowClawDawTimeline();
  timeline.shadowRoot = {
    innerHTML: "",
    getElementById: () => ({ style: {} }),
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  let getProjectCalls = 0;
  const origGetProject = scdaw.getProject.bind(scdaw);
  scdaw.getProject = () => {
    getProjectCalls++;
    return origGetProject();
  };

  try {
    statusbar._sync();
    timeline._updatePlayhead(480);
    assert.equal(
      getProjectCalls,
      0,
      "60fps _sync() and _updatePlayhead() must read scdaw.project.get() directly without cloning via scdaw.getProject()",
    );
  } finally {
    scdaw.getProject = origGetProject;
  }
});
