import test from "node:test";
import assert from "node:assert/strict";
import { scheduleClipGainAutomation } from "./schedule-clip-gain-automation.js";
import { FakeAudioContext } from "../../../test/helpers/fake-audio-context.mjs";

test("engine helpers: scheduleClipGainAutomation covers muted, flat, curve, and linearRamp fallback", () => {
  // Null guards
  scheduleClipGainAutomation(null, {}, 0, 1);
  scheduleClipGainAutomation({}, null, 0, 1);

  const ctx = new FakeAudioContext();

  // Muted clip
  const g1 = ctx.createGain();
  scheduleClipGainAutomation(g1.gain, { muted: true, gain: 0.9 }, 1.0, 2.0);
  assert.equal(g1.gain.events[0].val, 0);

  // Flat clip (no fades/envelope) & non-positive durSec
  const g2 = ctx.createGain();
  scheduleClipGainAutomation(g2.gain, { gain: 0.7 }, 0.5, 1.0);
  assert.equal(g2.gain.events[0].val, 0.7);

  const g3 = ctx.createGain();
  scheduleClipGainAutomation(g3.gain, { fadeIn: 0.5 }, 0.5, 0);
  assert.equal(g3.gain.events[0].val, 1.0);

  // Curve with setValueCurveAtTime & invalid fullDurSec fallback
  const g4 = ctx.createGain();
  scheduleClipGainAutomation(
    g4.gain,
    { gain: 1.0, fadeIn: 0.2, fadeOut: 0.2 },
    1.0,
    2.0,
    8,
    0.1,
    0,
  );
  assert.equal(g4.gain.events[0].type, "setValueCurveAtTime");
  assert.equal(g4.gain.events[0].values.length, 9);

  // Fallback without setValueCurveAtTime (uses linearRampToValueAtTime)
  const rampEvents = [];
  const legacyParam = {
    setValueAtTime: (val, time) => rampEvents.push({ type: "set", val, time }),
    linearRampToValueAtTime: (val, time) =>
      rampEvents.push({ type: "ramp", val, time }),
  };
  scheduleClipGainAutomation(
    legacyParam,
    {
      gain: 0.8,
      gainEnvelope: [
        { time: 0, value: 0 },
        { time: 1, value: 1 },
      ],
    },
    0,
    1.0,
    4,
  );
  assert.equal(rampEvents[0].type, "set");
  assert.equal(rampEvents.filter((e) => e.type === "ramp").length, 4);
});
