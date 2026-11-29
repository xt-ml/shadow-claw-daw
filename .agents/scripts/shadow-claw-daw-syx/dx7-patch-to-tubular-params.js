import { describeDx7Algorithm } from "./describe-dx7-algorithm.js";

/**
 * @param {Uint8Array} patch
 * @returns {string}
 */
function readPatchName(patch) {
  let out = "";
  for (let i = 145; i < 155; i++) {
    const ch = patch[i] & 0x7f;
    out += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : " ";
  }
  return out.trim() || "INIT VOICE";
}
/**
 * @param {number} rate
 * @param {number} minSec
 * @param {number} maxSec
 * @returns {number}
 */
function dx7RateToSeconds(rate, minSec, maxSec) {
  const clamped = Math.max(0, Math.min(99, Number(rate ?? 50)));
  const norm = (99 - clamped) / 99;
  return Number((minSec + Math.pow(norm, 2.2) * (maxSec - minSec)).toFixed(3));
}
/**
 * Converts a 155-byte unpacked DX7 VCED patch into ShadowClaw `tubular` parameters.
 *
 * @param {Uint8Array} patch
 * @param {number} [index=0]
 * @returns {{ index: number, name: string, algorithm: number, feedback: number, params: Record<string, any> }}
 */
export function dx7PatchToTubularParams(patch, index = 0) {
  const algorithm = (patch[134] & 0x1f) + 1;
  const feedback = patch[135] & 7;
  const name = readPatchName(patch);
  const desc = describeDx7Algorithm(algorithm);

  /** @type {Record<string, any>} */
  const params = {
    instrument: "tubular",
    patchName: name,
    algorithm,
    feedback,
    modIndex: 2.5,
    brightness: 1.0,
    attack: 0.01,
    decay: 0.5,
    sustain: 0.4,
    release: 0.3,
    lfoRate: Number((0.2 + (patch[137] / 99) * 14).toFixed(2)),
    lfoPitchDepth: Math.round((patch[139] / 99) * 80),
  };

  let carrierAttackSum = 0;
  let carrierDecaySum = 0;
  let carrierSustainSum = 0;
  let carrierReleaseSum = 0;
  let carrierCount = 0;
  let modLevelSum = 0;
  let modCount = 0;

  // VCED stores OP6 at idx=0 .. OP1 at idx=5
  for (let idx = 0; idx < 6; idx++) {
    const opNum = 6 - idx;
    const base = idx * 21;
    const r1 = patch[base + 0];
    const r2 = patch[base + 1];
    const r3 = patch[base + 2];
    const r4 = patch[base + 3];
    const l3 = patch[base + 6];
    const outLevel = patch[base + 16];
    const coarse = patch[base + 18] & 0x1f;
    const fine = patch[base + 19];
    const detuneRaw = patch[base + 20] & 0x0f;

    const coarseVal = coarse === 0 ? 0.5 : coarse;
    const ratio = Math.max(
      0.25,
      Math.min(16, Number((coarseVal * (1 + fine / 100)).toFixed(2))),
    );
    const level = Number((Math.max(0, Math.min(99, outLevel)) / 99).toFixed(2));
    const detune = Math.max(-100, Math.min(100, (detuneRaw - 7) * 7));
    const opAttack = dx7RateToSeconds(r1, 0.002, 1.8);
    const opDecay = dx7RateToSeconds((r2 + r3) / 2, 0.03, 3.5);
    const opRelease = dx7RateToSeconds(r4, 0.02, 3.5);

    params[`op${opNum}Ratio`] = ratio;
    params[`op${opNum}Level`] = level;
    params[`op${opNum}Detune`] = detune;
    params[`op${opNum}Attack`] = opAttack;
    params[`op${opNum}Decay`] = opDecay;

    const opInfo = desc.operators[opNum - 1];
    if (opInfo.isCarrier) {
      carrierAttackSum += opAttack;
      carrierDecaySum += opDecay;
      carrierSustainSum += Math.max(0, Math.min(1, l3 / 99));
      carrierReleaseSum += opRelease;
      carrierCount++;
    } else if (level > 0) {
      modLevelSum += level;
      modCount++;
    }
  }

  if (carrierCount > 0) {
    params.attack = Number((carrierAttackSum / carrierCount).toFixed(3));
    params.decay = Number((carrierDecaySum / carrierCount).toFixed(3));
    params.sustain = Number((carrierSustainSum / carrierCount).toFixed(2));
    params.release = Number((carrierReleaseSum / carrierCount).toFixed(3));
  }
  if (modCount > 0) {
    params.modIndex = Number(
      Math.max(0.2, Math.min(10, (modLevelSum / modCount) * 6.5)).toFixed(2),
    );
  }

  return { index, name, algorithm, feedback, params };
}
