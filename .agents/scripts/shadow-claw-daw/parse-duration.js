import { PPQN } from "./ppqn.js";

/**
 * Parses a duration value (pulse count or rhythmic string like `"1/8"`, `"4t"`, `"2 beats"`) into PPQN pulses.
 *
 * @param {number | string} dur
 * @returns {number}
 */
export function parseDuration(dur) {
  if (typeof dur === "number") return Math.max(1, Math.round(dur));
  if (typeof dur !== "string") return PPQN.SemiQuaver;
  const s = dur.trim().toLowerCase();
  if (s === "1/32" || s === "32nd") return PPQN.ThirtySecond; // 120
  if (s === "1/16t" || s === "16t") return PPQN.TripletSixteenth; // 160
  if (s === "1/16" || s === "16th" || s === "s") return PPQN.SemiQuaver; // 240
  if (s === "1/8t" || s === "8t") return PPQN.TripletEighth; // 320
  if (s === "1/16." || s === "16." || s === "ds")
    return Math.round(PPQN.SemiQuaver * 1.5); // 360
  if (s === "1/8" || s === "8th" || s === "e") return PPQN.Eighth; // 480
  if (s === "1/4t" || s === "4t") return PPQN.TripletQuarter; // 640
  if (s === "1/8." || s === "8." || s === "de" || s === "3/16")
    return PPQN.DottedEighth; // 720
  if (
    s === "1/4" ||
    s === "4th" ||
    s === "q" ||
    s === "quarter" ||
    s === "1 beat"
  )
    return PPQN.Quarter; // 960
  if (
    s === "1/4." ||
    s === "4." ||
    s === "dq" ||
    s === "dotted quarter" ||
    s === "3/8"
  )
    return PPQN.DottedQuarter; // 1440
  if (s === "1/2" || s === "half" || s === "h" || s === "2 beats")
    return PPQN.Half; // 1920
  if (
    s === "1/2." ||
    s === "2." ||
    s === "dh" ||
    s === "dotted half" ||
    s === "3/4"
  )
    return PPQN.DottedHalf; // 2880
  if (
    s === "1/1" ||
    s === "whole" ||
    s === "w" ||
    s === "4 beats" ||
    s === "1 bar"
  )
    return PPQN.Bar; // 3840

  const matchBeats = s.match(/^([\d.]+)\s*beats?$/);
  if (matchBeats) {
    return Math.max(1, Math.round(parseFloat(matchBeats[1]) * PPQN.Quarter));
  }
  const matchBars = s.match(/^([\d.]+)\s*bars?$/);
  if (matchBars) {
    return Math.max(1, Math.round(parseFloat(matchBars[1]) * PPQN.Bar));
  }
  const num = parseFloat(s);
  return !isNaN(num) && num > 0 ? Math.round(num) : PPQN.SemiQuaver;
}
