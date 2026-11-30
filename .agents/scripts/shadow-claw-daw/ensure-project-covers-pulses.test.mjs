import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { automationValueAt } from "./automation-value-at.js";
import { beatsPerBar } from "./beats-per-bar.js";
import { computeClipPlaybackParams } from "./compute-clip-playback-params.js";
import { computeEventsInRange } from "./compute-events-in-range.js";
import { computeProjectTotalPulses } from "./compute-project-total-pulses.js";
import { createProject as createDefaultProject } from "./create-project.js";
import { decodeWavHeader } from "./decode-wav-header.js";
import { ensureProjectCoversPulses } from "./ensure-project-covers-pulses.js";
import { evaluateClipGainEnvelope } from "./evaluate-clip-gain-envelope.js";
import { evaluateGainPointsAt } from "./evaluate-gain-points-at.js";
import { getBarTimeline } from "./get-bar-timeline.js";
import { normalizeFadeType } from "./normalize-fade-type.js";
import { normalizeGainEnvelope } from "./normalize-gain-envelope.js";
import { normalizeNotes } from "./normalize-notes.js";
import { normalizeSignature } from "./normalize-signature.js";
import { peakAndRms } from "./peak-and-rms.js";
import { pulseToBarBeat } from "./pulse-to-bar-beat.js";
import { resolveMidiMappingDefaults } from "./resolve-midi-mapping-defaults.js";
import { resolveTrackNotes } from "./resolve-track-notes.js";

describe("project extension and core utility helpers", () => {
  it("covers ensureProjectCoversPulses and small core utility branches", () => {
    // ensureProjectCoversPulses with multi-signature map
    const proj = createDefaultProject();
    proj.signatureMap = [
      { bar: 1, signature: [4, 4] },
      { bar: 2, signature: [3, 4] },
    ];
    ensureProjectCoversPulses(null, 100);
    ensureProjectCoversPulses(proj, 20000);
    assert.ok(proj.lengthBars >= 4);

    // Small core utility branches
    assert.equal(beatsPerBar([3, 4]), 3);
    assert.equal(normalizeFadeType("unknown"), "linear");
    assert.equal(normalizeFadeType(null), "linear");
    assert.deepEqual(normalizeSignature([6, 8]), [6, 8]);
    assert.equal(normalizeGainEnvelope(null).length, 0);
    assert.equal(evaluateGainPointsAt([], 0.5), 1);
    assert.equal(evaluateClipGainEnvelope({}, 0.5, 1), 1);
    assert.equal(typeof automationValueAt([], 0), "number");
    assert.ok(computeClipPlaybackParams({ startSec: 0, durationSec: 1 }, 0.5));
    assert.ok(computeProjectTotalPulses(proj) > 0);
    assert.ok(getBarTimeline(proj).length > 0);
    assert.ok(pulseToBarBeat(1000, proj).bar >= 1);
    assert.ok(peakAndRms(new Float32Array(0)));
    assert.ok(resolveMidiMappingDefaults("synth"));
    assert.ok(
      Array.isArray(
        normalizeNotes([{ position: 0, pitch: "C4", duration: "1/4" }]),
      ),
    );
    assert.ok(Array.isArray(resolveTrackNotes(proj.tracks[0], proj)));
    assert.ok(Array.isArray(computeEventsInRange(proj, 0, 3840)));
    assert.throws(() => decodeWavHeader(new Uint8Array(10)));
  });
});
