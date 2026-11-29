/** @import { DawNote } from "../types.js" */
import { PPQN } from "./ppqn.js";

/**
 * Applies micro-timing groove displacement using classic templates.
 * Ported from openDAW Zeitgeist Groove Engine & GrooveCurves.
 *
 * @param {DawNote[]} notes
 * @param {{ template?: string, amount?: number }} [options={}]
 * @returns {DawNote[]}
 */
export function applyZeitgeistGroove(notes, options = {}) {
  const template = String(options.template || "swing16").toLowerCase();
  const amount = Math.max(0, Math.min(1.0, options.amount ?? 0.5));
  if (amount === 0 || template === "straight") {
    return [...notes];
  }

  return notes.map((n) => {
    let newPos = n.position;
    const beatPos = newPos % PPQN.Quarter;
    const normPhase = beatPos / PPQN.Quarter;

    if (template === "mpc60") {
      if (beatPos >= 180 && beatPos <= 300) {
        newPos += Math.round(amount * 110);
      }
    } else if (template === "sp1200") {
      if (beatPos >= 180 && beatPos <= 300) {
        newPos += Math.round(amount * 90);
      }
    } else if (template === "swing16") {
      if (beatPos >= 180 && beatPos <= 300) {
        newPos += Math.round(amount * 120);
      }
    } else if (template === "shuffle") {
      if (beatPos >= 180 && beatPos <= 300) {
        newPos += Math.round(amount * 160);
      }
    } else if (template === "laidback") {
      if (beatPos > 0) {
        newPos += Math.round(amount * 35);
      }
    } else if (template === "rushed") {
      if (beatPos > 0) {
        newPos = Math.max(0, newPos - Math.round(amount * 35));
      }
    } else if (template === "scurve") {
      const warpedPhase =
        normPhase < 0.5
          ? 0.5 - 0.5 * Math.pow(1.0 - 2.0 * normPhase, 2.0)
          : 0.5 + 0.5 * Math.pow(2.0 * normPhase - 1.0, 2.0);
      const shift = (warpedPhase - normPhase) * PPQN.Quarter * amount;
      newPos = Math.max(0, Math.round(newPos + shift));
    } else if (template === "power") {
      const warpedPhase = 1.0 - Math.pow(1.0 - normPhase, 2.0);
      const shift = (warpedPhase - normPhase) * PPQN.Quarter * amount;
      newPos = Math.max(0, Math.round(newPos + shift));
    }

    return { ...n, position: Math.max(0, newPos) };
  });
}
