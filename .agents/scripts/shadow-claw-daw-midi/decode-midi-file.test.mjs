import test from "node:test";
import assert from "node:assert/strict";
import { decodeMidiFile } from "./decode-midi-file.js";

test("decodeMidiFile malformed and complex tracks", () => {
  // Error branches in decodeMidiFile
  assert.throws(() => decodeMidiFile(new Uint8Array(4)), /buffer too short/);
  const badMagic = new Uint8Array(14);
  assert.throws(() => decodeMidiFile(badMagic), /expected 'MThd'/);

  const badHdrLen = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 4, 0, 1, 0, 1, 0x01, 0xe0,
  ]);
  assert.throws(() => decodeMidiFile(badHdrLen), /header length/);

  const smpte = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 1, 0x80, 0x18,
  ]);
  assert.throws(() => decodeMidiFile(smpte), /SMPTE/);

  // Running status error
  const badRunning = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54,
    0x72, 0x6b, 0, 0, 0, 4, 0x00, 0x3c, 0x40, 0x00,
  ]);
  assert.throws(() => decodeMidiFile(badRunning), /running status error/);

  // Hand-crafted SMF with unknown chunk, SysEx, running status, overlapping note-on,
  // channel aftertouch, CC, program change, text event, multiple tempos/sigs, unclosed note
  const trkBody = [
    0x00,
    0xff,
    0x01,
    0x04,
    0x44,
    0x72,
    0x75,
    0x6d, // TEXT_EVENT "Drum"
    0x00,
    0xff,
    0x51,
    0x03,
    0x07,
    0xa1,
    0x20, // SET_TEMPO 120
    0x60,
    0xff,
    0x51,
    0x03,
    0x06,
    0x1a,
    0x80, // SET_TEMPO 150
    0x00,
    0xff,
    0x58,
    0x04,
    0x03,
    0x02,
    0x18,
    0x08, // TIME_SIG 3/4
    0x60,
    0xff,
    0x58,
    0x04,
    0x04,
    0x02,
    0x18,
    0x08, // TIME_SIG 4/4
    0x00,
    0xf0,
    0x02,
    0x7e,
    0xf7, // SysEx
    0x00,
    0xc0,
    0x05, // Program change 5
    0x00,
    0xd0,
    0x40, // Channel aftertouch
    0x00,
    0xb0,
    0x07,
    0x64, // CC
    0x00,
    0x90,
    60,
    100, // Note on 60
    0x30,
    60,
    90, // Running status overlapping note on 60 (closes previous)
    0x30,
    60,
    0, // Running status note-on vel=0 (note off)
    0x10,
    64,
    80, // Unclosed note 64 (flushed at end)
  ];
  const fullBytes = new Uint8Array([
    0x4d,
    0x54,
    0x68,
    0x64,
    0,
    0,
    0,
    6,
    0,
    1,
    0,
    3,
    0x01,
    0xe0,
    // Unknown chunk
    0x58,
    0x58,
    0x58,
    0x58,
    0,
    0,
    0,
    2,
    0x00,
    0x00,
    // MTrk
    0x4d,
    0x54,
    0x72,
    0x6b,
    0,
    0,
    0,
    trkBody.length,
    ...trkBody,
    // Truncated 3rd track header (hits offset + 8 > bytes.length)
    0x4d,
    0x54,
  ]);
  const decoded = decodeMidiFile(fullBytes.buffer);
  assert.equal(decoded.tracks.length, 1);
  assert.equal(decoded.tracks[0].program, 5);
  assert.equal(decoded.tracks[0].notes.length, 3);
  assert.equal(decoded.tempoMap.length, 2);
  assert.equal(decoded.signatureMap.length, 2);
});
