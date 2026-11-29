import { DX7_PATCH_SIZE } from "./dx7-patch-size.js";
import { describeDx7Algorithm } from "./describe-dx7-algorithm.js";

/**
 * @param {number} sec
 * @param {number} minSec
 * @param {number} maxSec
 * @returns {number}
 */
function secondsToDx7Rate(sec, minSec, maxSec) {
  const norm = Math.max(
    0,
    Math.min(1, (Number(sec ?? minSec) - minSec) / (maxSec - minSec)),
  );
  return Math.max(
    0,
    Math.min(99, Math.round(99 - Math.pow(norm, 1 / 2.2) * 99)),
  );
}
/**
 * Encodes ShadowClaw `tubular` parameters into a 155-byte DX7 VCED patch buffer.
 *
 * @param {Record<string, any>} [params={}]
 * @param {string | null} [name=null]
 * @returns {Uint8Array}
 */
export function tubularParamsToDx7Patch(params = {}, name = null) {
  const patch = new Uint8Array(DX7_PATCH_SIZE);
  const algorithm = Math.max(
    1,
    Math.min(32, Math.round(Number(params.algorithm ?? 1))),
  );
  const feedback = Math.max(
    0,
    Math.min(7, Math.round(Number(params.feedback ?? 4))),
  );
  const desc = describeDx7Algorithm(algorithm);

  const defaultLevels = [1.0, 0.75, 0.6, 0.45, 0.0, 0.0];
  const defaultRatios = [1.0, 2.0, 1.0, 3.0, 1.0, 4.0];

  for (let idx = 0; idx < 6; idx++) {
    const opNum = 6 - idx;
    const base = idx * 21;
    const ratio = Number(params[`op${opNum}Ratio`] ?? defaultRatios[opNum - 1]);
    const level = Number(params[`op${opNum}Level`] ?? defaultLevels[opNum - 1]);
    const detune = Number(params[`op${opNum}Detune`] ?? 0);
    const opAtk = Number(params[`op${opNum}Attack`] ?? params.attack ?? 0.01);
    const opDec = Number(params[`op${opNum}Decay`] ?? params.decay ?? 0.5);
    const isCarrier = desc.operators[opNum - 1].isCarrier;
    const susVal = isCarrier ? Number(params.sustain ?? 0.4) : 0.2;

    const r1 = secondsToDx7Rate(opAtk, 0.002, 1.8);
    const r2 = secondsToDx7Rate(opDec, 0.03, 3.5);
    const r4 = secondsToDx7Rate(Number(params.release ?? 0.3), 0.02, 3.5);

    patch[base + 0] = r1;
    patch[base + 1] = r2;
    patch[base + 2] = r2;
    patch[base + 3] = r4;
    patch[base + 4] = 99;
    patch[base + 5] = 99;
    patch[base + 6] = Math.max(0, Math.min(99, Math.round(susVal * 99)));
    patch[base + 7] = 0;
    patch[base + 16] = Math.max(0, Math.min(99, Math.round(level * 99)));

    // Coarse / Fine ratio
    const clampedRatio = Math.max(0.5, Math.min(31.99, ratio));
    const coarse =
      clampedRatio < 1.0 ? 0 : Math.min(31, Math.floor(clampedRatio));
    const baseRatio = coarse === 0 ? 0.5 : coarse;
    const fine = Math.max(
      0,
      Math.min(99, Math.round((clampedRatio / baseRatio - 1) * 100)),
    );
    patch[base + 17] = 0; // ratio mode
    patch[base + 18] = coarse;
    patch[base + 19] = fine;
    patch[base + 20] = Math.max(0, Math.min(14, Math.round(7 + detune / 7)));
  }

  // Pitch EG neutral (levels = 50, rates = 99)
  patch[126] = 99;
  patch[127] = 99;
  patch[128] = 99;
  patch[129] = 99;
  patch[130] = 50;
  patch[131] = 50;
  patch[132] = 50;
  patch[133] = 50;

  patch[134] = algorithm - 1;
  patch[135] = feedback;
  patch[136] = 1; // osc key sync
  patch[137] = Math.max(
    0,
    Math.min(99, Math.round(((Number(params.lfoRate ?? 4) - 0.2) / 14) * 99)),
  );
  patch[139] = Math.max(
    0,
    Math.min(99, Math.round((Number(params.lfoPitchDepth ?? 0) / 80) * 99)),
  );
  patch[143] = 3; // pitch mod sens
  patch[144] = 24; // transpose C3

  const cleanName = String(name || params.patchName || "SCDAW FM")
    .slice(0, 10)
    .padEnd(10, " ");
  for (let i = 0; i < 10; i++) {
    const code = cleanName.charCodeAt(i);
    patch[145 + i] = code >= 32 && code < 127 ? code : 32;
  }
  return patch;
}
