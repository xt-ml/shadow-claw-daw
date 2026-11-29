/**
 * Supported STFT analysis/synthesis window function identifiers.
 * @type {readonly string[]}
 */
export const WINDOW_FUNCTIONS = Object.freeze([
  "rectangular",
  "bartlett",
  "hamming",
  "hann",
  "blackman",
  "blackmanHarris",
]);
