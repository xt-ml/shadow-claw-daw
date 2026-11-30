import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describeDx7Algorithm } from "./describe-dx7-algorithm.js";
import { dx7PatchToTubularParams } from "./dx7-patch-to-tubular-params.js";
import { dx7SysexChecksum } from "./dx7-sysex-checksum.js";
import { encodeDx7SysexBank } from "./encode-dx7-sysex-bank.js";
import { parseDx7Sysex } from "./parse-dx7-sysex.js";
import { renderAlgorithmSvg } from "./render-algorithm-svg.js";
import { tubularParamsToDx7Patch } from "./tubular-params-to-dx7-patch.js";

describe("shadow-claw-daw-syx", () => {
  it("parses raw 4096-byte bank, raw 155-byte voice, errors, checksum mismatch, describe/render/convert", () => {
    const patch = tubularParamsToDx7Patch({
      algorithm: 5,
      feedback: 0.4,
      name: "TEST",
    });
    assert.equal(patch.length, 155);
    assert.equal(parseDx7Sysex(patch).length, 1);

    const bankSyx = encodeDx7SysexBank([
      { name: "P1", algorithm: 1, feedback: 0.2 },
    ]);
    const rawBankBody = bankSyx.subarray(6, 6 + 4096);
    assert.equal(parseDx7Sysex(rawBankBody).length, 32);

    // Checksum mismatch on bank
    const badBank = new Uint8Array(bankSyx);
    badBank[6 + 4096] ^= 0x01;
    assert.throws(() => parseDx7Sysex(badBank), /checksum/);

    // Single voice SysEx valid + bad checksum
    const single = new Uint8Array(163);
    single[0] = 0xf0;
    single[1] = 0x43;
    single[2] = 0x00;
    single[3] = 0x00;
    single[4] = 0x01;
    single[5] = 0x1b;
    single.set(patch, 6);
    single[161] = dx7SysexChecksum(patch);
    single[162] = 0xf7;
    assert.equal(parseDx7Sysex(single).length, 1);

    single[161] ^= 0x01;
    assert.throws(() => parseDx7Sysex(single), /checksum/);

    // Unterminated, unsupported length, empty
    assert.throws(
      () => parseDx7Sysex(new Uint8Array([0xf0, 0x43])),
      /Unterminated/,
    );
    assert.throws(
      () => parseDx7Sysex(new Uint8Array([0xf0, 0x43, 0xf7])),
      /Unsupported/,
    );
    assert.throws(
      () => parseDx7Sysex(new Uint8Array([0x00, 0x01])),
      /No DX7 voices/,
    );

    assert.ok(describeDx7Algorithm(32).carriers.length > 0);
    assert.match(renderAlgorithmSvg(1), /<svg/);
    assert.ok(dx7PatchToTubularParams(patch, 0).params);
  });

  it("handles extra algorithms, ArrayBuffer input, and empty encode/convert", () => {
    for (const alg of [0, 1, 5, 7, 16, 19, 24, 32, 99]) {
      describeDx7Algorithm(alg);
      renderAlgorithmSvg(alg, { width: 240, height: 160, highlightOp: 1 });
    }
    const bankEmpty = encodeDx7SysexBank([]);
    assert.equal(parseDx7Sysex(bankEmpty.buffer).length, 32);
    assert.equal(tubularParamsToDx7Patch({}).length, 155);
  });
});
