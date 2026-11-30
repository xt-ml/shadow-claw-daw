import test from "node:test";
import assert from "node:assert/strict";
import { encodeMidiMessage } from "./encode-midi-message.js";

test("encodeMidiMessage", () => {
  // encodeMidiMessage
  assert.equal(encodeMidiMessage(null).length, 0);
  assert.deepEqual(
    Array.from(
      encodeMidiMessage({
        type: "note-on",
        channel: 1,
        pitch: 60,
        velocity: 1.0,
      }),
    ),
    [0x91, 60, 127],
  );
  assert.deepEqual(
    Array.from(
      encodeMidiMessage({ type: "note-on", pitch: 64, velocity: 100 }),
    ),
    [0x90, 64, 100],
  );
  assert.deepEqual(
    Array.from(encodeMidiMessage({ type: "note-off", pitch: 60 })),
    [0x80, 60, 0],
  );
  assert.deepEqual(
    Array.from(encodeMidiMessage({ type: "cc", controller: 74, value: 64 })),
    [0xb0, 74, 64],
  );
  assert.deepEqual(
    Array.from(encodeMidiMessage({ type: "cc", controller: 1, normalized: 1 })),
    [0xb0, 1, 127],
  );
  assert.deepEqual(
    Array.from(encodeMidiMessage({ type: "pitch-bend", value: -1 })),
    [0xe0, 0, 0],
  );
  assert.deepEqual(
    Array.from(encodeMidiMessage({ type: "pitch-bend", value: 1 })),
    [0xe0, 127, 127],
  );
  assert.deepEqual(Array.from(encodeMidiMessage({ type: "clock" })), [0xf8]);
  assert.deepEqual(Array.from(encodeMidiMessage({ type: "start" })), [0xfa]);
  assert.deepEqual(Array.from(encodeMidiMessage({ type: "continue" })), [0xfb]);
  assert.deepEqual(Array.from(encodeMidiMessage({ type: "stop" })), [0xfc]);
  assert.equal(encodeMidiMessage({ type: "unknown" }).length, 0);
});
