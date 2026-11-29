/**
 * Parses parameters from strings, rawInput, or JSON objects.
 *
 * @param {string | Record<string, any>} params
 * @returns {{ min: number, max: number }}
 */
export function parseRandomNumberParams(params) {
  let min = 1;
  let max = 1000000;
  /** @type {Record<string, any>} */
  let obj = {};

  if (typeof params === "string") {
    const trimmed = params.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        obj = JSON.parse(trimmed);
      } catch (e) {}
    } else {
      const numbers = trimmed.match(/\b\d+\b/g);
      if (numbers && numbers.length > 0) {
        if (numbers.length === 1) {
          max = Number(numbers[0]);
        } else {
          min = Number(numbers[0]);
          max = Number(numbers[1]);
        }
      }
    }
  } else if (params && typeof params === "object") {
    obj =
      params.rawInput && typeof params.rawInput === "object"
        ? params.rawInput
        : params;
    if (typeof params.rawInput === "string") {
      const trimmed = params.rawInput.trim();
      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        try {
          obj = JSON.parse(trimmed);
        } catch (e) {}
      }
    }
  }

  if (obj.min !== undefined && !isNaN(Number(obj.min))) {
    min = Number(obj.min);
  }
  if (obj.max !== undefined && !isNaN(Number(obj.max))) {
    max = Number(obj.max);
  }

  if (min > max) {
    const temp = min;
    min = max;
    max = temp;
  }

  return { min, max };
}
