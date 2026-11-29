/**
 * Formats a numeric knob parameter value with an appropriate unit label.
 *
 * @param {number | string} val
 * @param {string} [unit]
 * @returns {string}
 */
export function formatValueWithUnit(val, unit = "") {
  const num = Number(val);
  if (unit === "Hz") {
    return `${Math.round(num)} Hz`;
  }
  if (unit === "s") {
    return num < 1.0 ? `${Math.round(num * 1000)} ms` : `${num.toFixed(2)} s`;
  }
  if (unit === "dB" || unit === "db") {
    return `${num > 0 ? "+" : ""}${Number.isInteger(num) ? num : num.toFixed(1)} dB`;
  }
  if (unit === "pan") {
    if (Math.abs(num) < 0.05) return "C";
    return num < 0
      ? `L${Math.round(Math.abs(num) * 100)}`
      : `R${Math.round(num * 100)}`;
  }
  if (unit === "%") {
    return `${Math.round(num * 100)}%`;
  }
  return Number.isInteger(num)
    ? `${num}`
    : `${num.toFixed(2)}${unit ? " " + unit : ""}`;
}
