import { DX7_ALGORITHMS } from "./dx7-algorithms.js";
import { FB_IN } from "./fb-in.js";
import { FB_OUT } from "./fb-out.js";
import { OUT_BUS_ADD } from "./out-bus-add.js";

/**
 * Decodes a DX7 algorithm (1..32) into per-operator carrier, feedback,
 * and modulation target metadata.
 *
 * @param {number} [algorithm=1] - 1-based DX7 algorithm number (1..32)
 * @returns {{
 *   algorithm: number,
 *   operators: Array<{ op: number, isCarrier: boolean, hasFeedback: boolean, targets: number[], modulatedBy: number[] }>,
 *   carriers: number[],
 *   modulators: number[],
 *   edges: Array<{ from: number, to: number }>,
 * }}
 */
export function describeDx7Algorithm(algorithm = 1) {
  const clamped = Math.max(1, Math.min(32, Math.round(Number(algorithm) || 1)));
  const row = DX7_ALGORITHMS[clamped - 1];
  /** @type {Map<number, { op: number, isCarrier: boolean, hasFeedback: boolean, targets: number[], modulatedBy: number[] }>} */
  const opsByNum = new Map();
  for (let op = 1; op <= 6; op++) {
    opsByNum.set(op, {
      op,
      isCarrier: false,
      hasFeedback: false,
      targets: [],
      modulatedBy: [],
    });
  }

  /** @type {number[][]} */
  const busProducers = [[], [], []];
  /** @type {Array<{ from: number, to: number }>} */
  const edges = [];

  for (let idx = 0; idx < 6; idx++) {
    const opNum = 6 - idx;
    const flags = row[idx];
    const add = (flags & OUT_BUS_ADD) !== 0;
    const inbus = (flags >> 4) & 3;
    const outbus = flags & 3;
    const info = opsByNum.get(opNum);
    if (!info) continue;

    if (outbus === 0) info.isCarrier = true;
    if ((flags & (FB_IN | FB_OUT)) !== 0) info.hasFeedback = true;

    if (inbus > 0 && busProducers[inbus].length > 0) {
      for (const srcOp of busProducers[inbus]) {
        const srcInfo = opsByNum.get(srcOp);
        if (srcInfo && !srcInfo.targets.includes(opNum))
          srcInfo.targets.push(opNum);
        if (!info.modulatedBy.includes(srcOp)) info.modulatedBy.push(srcOp);
        edges.push({ from: srcOp, to: opNum });
      }
    }

    if (outbus > 0) {
      if (add) {
        if (!busProducers[outbus].includes(opNum)) {
          busProducers[outbus].push(opNum);
        }
      } else {
        busProducers[outbus] = [opNum];
      }
    }
  }

  /** @type {Array<{ op: number, isCarrier: boolean, hasFeedback: boolean, targets: number[], modulatedBy: number[] }>} */
  const operators = [];
  /** @type {number[]} */
  const carriers = [];
  /** @type {number[]} */
  const modulators = [];
  for (let op = 1; op <= 6; op++) {
    const info = opsByNum.get(op);
    if (!info) continue;
    operators.push(info);
    if (info.isCarrier) carriers.push(op);
    else modulators.push(op);
  }

  return { algorithm: clamped, operators, carriers, modulators, edges };
}
