import test from "node:test";
import assert from "node:assert/strict";
import { SoftwareMidiInput } from "./software-midi-input.js";

test("SoftwareMidiInput", () => {
  // SoftwareMidiInput
  const noteLog = [];
  const fakeEngine = {
    selectedTrackId: { get: () => "trk_1" },
    liveNoteOn: (t, p, v) => {
      noteLog.push(["on", t, p, v]);
      return { stop() {} };
    },
    liveNoteOff: (t, p) => noteLog.push(["off", t, p]),
  };

  const sw = new SoftwareMidiInput(fakeEngine);
  assert.equal(sw.setOctave(NaN), 4);
  assert.equal(sw.setOctave(10), 7);
  assert.equal(sw.shiftOctave(-3), 4);
  assert.equal(sw.setVelocity(NaN), 0.8);
  assert.equal(sw.setVelocity(0.01), 0.05);
  assert.equal(sw.setVelocity(0.9), 0.9);

  assert.equal(sw.resolveOctaveDelta("z"), -1);
  assert.equal(sw.resolveOctaveDelta("x"), 1);
  assert.equal(sw.resolveOctaveDelta(null, { code: "KeyZ" }), -1);
  assert.equal(sw.resolveOctaveDelta(null, { code: "KeyX" }), 1);
  assert.equal(sw.resolveOctaveDelta("q"), 0);

  // keyDown / keyUp / repeat / duplicate / shouldReleasePitch / releaseHeldKeys / releaseAll
  assert.equal(sw.keyDown("a", { repeat: true }), null);
  assert.equal(sw.keyDown(null), null);
  assert.equal(sw.keyDown("1"), null);

  const p1 = sw.keyDown("a", { code: "KeyA" });
  assert.equal(p1, 60);
  assert.equal(sw.keyDown("a", { code: "KeyA" }), null); // already held
  assert.equal(sw.isPitchHeldByKey(60, "trk_1"), true);

  // keyUp blocked by shouldReleasePitch
  sw.keyUp("a", { code: "KeyA", shouldReleasePitch: () => false });
  assert.equal(noteLog.filter((e) => e[0] === "off").length, 0);

  // keyDown by key only, keyUp by key only
  sw.keyDown("s");
  sw.keyUp("s");
  assert.equal(noteLog.filter((e) => e[0] === "off").length, 1);

  // keyUp edge: empty key/code and unknown key
  sw.keyUp(null);
  sw.keyUp("unknown-key");

  // Layout toggle releases held keys
  sw.keyDown("a", { code: "KeyA" });
  assert.equal(sw.toggleKeyLayout(), "two-octave");
  assert.equal(sw.toggleKeyLayout(), "ableton");
  assert.equal(sw.setKeyLayout("invalid"), "ableton");

  // releaseAll releases both _heldKeys and _heldPitches
  sw.noteOn(67, 0.7, "trk_1");
  sw.keyDown("d", { code: "KeyD" });
  sw.releaseAll();
  assert.equal(sw.isPitchHeldByKey(64), false);

  // Null engine guards
  const swNull = new SoftwareMidiInput(null);
  assert.equal(swNull.noteOn(60), null);
  swNull.noteOff(60);
});
