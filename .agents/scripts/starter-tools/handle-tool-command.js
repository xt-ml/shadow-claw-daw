import { executeGenerateRandomNumber } from "./execute-generate-random-number.js";

/**
 * Universal tool command dispatcher.
 *
 * @param {string} type
 * @param {string | Record<string, any>} params
 * @returns {Promise<string | number>}
 */
export async function handleToolCommand(type, params) {
  if (type === "generate_random_number" || type === "random_number") {
    return executeGenerateRandomNumber(params);
  }
  throw new Error(`Unknown tool command: ${type}`);
}
