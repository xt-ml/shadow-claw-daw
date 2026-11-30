import test from "node:test";
import assert from "node:assert/strict";
import { parseMidiMessage } from "./parse-midi-message.js";

test("parseMidiMessage", () => {
  // parseMidiMessage
  assert.deepEqual(parseMidiMessage(null), { type: "ignore" });
  assert.deepEqual(parseMidiMessage([]), { type: "ignore" });
  assert.deepEqual(parseMidiMessage([0xf8]), { type: "clock" });
  assert.deepEqual(parseMidiMessage([0xfa]), { type: "start" });
  assert.deepEqual(parseMidiMessage([0xfb]), { type: "continue" });
  assert.deepEqual(parseMidiMessage([0xfc]), { type: "stop" });
  assert.deepEqual(parseMidiMessage([0xf2, 0x05]), { type: "ignore" });
  assert.deepEqual(parseMidiMessage([0xf2, 0x02, 0x01]), {
    type: "song-position",
    midiBeats: 130,
  });
  assert.deepEqual(parseMidiMessage([0xf0, 0x7e, 0xf7]), { type: "ignore" });
  assert.deepEqual(parseMidiMessage([0x90, 60]), { type: "ignore" });
  assert.equal(parseMidiMessage([0x90, 60, 0]).type, "note-off");
  assert.equal(parseMidiMessage([0x92, 60, 127]).type, "note-on");
  assert.deepEqual(parseMidiMessage([0x80, 60]), { type: "ignore" });
  assert.equal(parseMidiMessage([0x81, 60, 64]).type, "note-off");
  assert.deepEqual(parseMidiMessage([0xb0, 1]), { type: "ignore" });
  assert.equal(parseMidiMessage([0xb0, 74, 127]).normalized, 1);
  assert.deepEqual(parseMidiMessage([0xe0, 0]), { type: "ignore" });
  assert.equal(parseMidiMessage([0xe0, 0, 64]).value, 0);
  assert.equal(parseMidiMessage([0xe0, 127, 127]).value, 1);
  assert.equal(parseMidiMessage([0xe0, 0, 0]).value, -1);
  assert.deepEqual(parseMidiMessage([0xc0]), { type: "ignore" });
  assert.deepEqual(parseMidiMessage([0xc3, 5]), {
    type: "program-change",
    channel: 3,
    program: 5,
  });
  assert.deepEqual(parseMidiMessage([0xd0]), { type: "ignore" });
  assert.equal(parseMidiMessage([0xd1, 127]).type, "channel-aftertouch");
  assert.deepEqual(parseMidiMessage([0xa0, 60]), { type: "ignore" });
  assert.equal(parseMidiMessage([0xa0, 60, 64]).type, "poly-aftertouch");
  assert.deepEqual(parseMidiMessage([0x10, 0, 0]), { type: "ignore" });
});
