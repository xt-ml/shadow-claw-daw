import test from "node:test";
import assert from "node:assert/strict";
import { DX7_ALGORITHMS } from "./dx7-algorithms.js";
import { describeDx7Algorithm } from "./describe-dx7-algorithm.js";
import { renderAlgorithmSvg } from "./render-algorithm-svg.js";
import { parseDx7Sysex } from "./parse-dx7-sysex.js";
import { encodeDx7SysexVoice } from "./encode-dx7-sysex-voice.js";
import { encodeDx7SysexBank } from "./encode-dx7-sysex-bank.js";

test("shadow-claw-daw-syx: decodes all 32 DX7 algorithms, generates SVG diagrams, and round-trips .syx voice & 32-voice banks", () => {
  assert.equal(DX7_ALGORITHMS.length, 32);

  // Alg 1: carriers OP1 & OP3, feedback on OP6
  const alg1 = describeDx7Algorithm(1);
  assert.deepEqual(alg1.carriers, [1, 3]);
  assert.equal(alg1.operators[5].hasFeedback, true);

  // Alg 5: 3 dual-op stacks (carriers 1, 3, 5)
  const alg5 = describeDx7Algorithm(5);
  assert.deepEqual(alg5.carriers, [1, 3, 5]);
  assert.ok(alg5.operators[1].targets.includes(1));

  // Alg 32: all 6 operators are carriers
  const alg32 = describeDx7Algorithm(32);
  assert.deepEqual(alg32.carriers, [1, 2, 3, 4, 5, 6]);

  const svg = renderAlgorithmSvg(5, 2);
  assert.match(svg, /<svg[^>]+class="scdaw-synth__algo-svg"/);
  assert.match(svg, /OP1/);
  assert.match(svg, /OP6/);

  // Single 163-byte VCED round-trip
  const voiceBytes = encodeDx7SysexVoice(
    {
      algorithm: 5,
      feedback: 6,
      op1Ratio: 1.0,
      op1Level: 0.99,
      op2Ratio: 2.0,
      op2Level: 0.65,
      patchName: "TEST EP",
    },
    "TEST EP",
  );
  assert.equal(voiceBytes.length, 163);
  const parsedVoice = parseDx7Sysex(voiceBytes);
  assert.equal(parsedVoice.length, 1);
  assert.equal(parsedVoice[0].name, "TEST EP");
  assert.equal(parsedVoice[0].algorithm, 5);
  assert.equal(parsedVoice[0].feedback, 6);
  assert.equal(parsedVoice[0].params.op2Ratio, 2);

  // 4104-byte 32-voice cartridge round-trip
  const bankBytes = encodeDx7SysexBank([
    { name: "BANK P1", params: { algorithm: 16, feedback: 5, op1Ratio: 1 } },
    { name: "BANK P2", params: { algorithm: 32, feedback: 2, op1Ratio: 2 } },
  ]);
  assert.equal(bankBytes.length, 4104);
  const parsedBank = parseDx7Sysex(bankBytes);
  assert.equal(parsedBank.length, 32);
  assert.equal(parsedBank[0].name, "BANK P1");
  assert.equal(parsedBank[0].algorithm, 16);
  assert.equal(parsedBank[1].name, "BANK P2");
  assert.equal(parsedBank[1].algorithm, 32);
});
