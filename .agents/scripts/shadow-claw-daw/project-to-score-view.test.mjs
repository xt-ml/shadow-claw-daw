import test from "node:test";
import assert from "node:assert/strict";
import { projectToScoreView } from "./project-to-score-view.js";
import { createProject as createDefaultProject } from "./create-project.js";

test("projectToScoreView edge cases", () => {
  const scoreProj = createDefaultProject();
  scoreProj.tracks.push({
    id: "t-audio",
    name: "Audio",
    kind: "audio",
    notes: [],
    audioClips: [],
  });
  const view = projectToScoreView(scoreProj, { includeNotes: true });
  assert.ok(view);
});
