import { generateRandomNumber } from "./generate-random-number.js";
import { parseRandomNumberParams } from "./parse-random-number-params.js";

/**
 * Tool execution handler for generate_random_number.
 *
 * @param {string | Record<string, any>} params
 * @returns {number}
 */
export function executeGenerateRandomNumber(params) {
  const { min, max } = parseRandomNumberParams(params);
  return generateRandomNumber(min, max);
}
