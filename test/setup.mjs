import { after } from "node:test";

const intentionalErrorPrefixes = [
  "nothing recorded",
  "Recording error:",
  "Failed to import MIDI mappings:",
  "Failed to load project from conversation:",
  "Import error:",
  "Failed to write bounce to conversation files:",
  "Failed to write stems to conversation files:",
  "Error opening file from browser:",
  "Press URL error:",
  "Save/Export error:",
  "Context-sensitive drop handling failed:",
  "[scdaw] Failed to load song from URL:",
];

const unexpectedErrors = [];
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

/**
 * Formats console arguments into a single string for prefix matching.
 *
 * @param {unknown[]} args
 * @returns {string}
 */
function formatArgs(args) {
  return args
    .map((value) => {
      if (value instanceof Error) return `${value.name}: ${value.message}`;
      if (typeof value === "string") return value;
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    })
    .join(" ");
}

console.error = (...args) => {
  const message = formatArgs(args);

  if (!intentionalErrorPrefixes.some((prefix) => message.includes(prefix))) {
    unexpectedErrors.push(message);
  }
};

console.warn = (...args) => {
  const message = formatArgs(args);

  if (!intentionalErrorPrefixes.some((prefix) => message.includes(prefix))) {
    originalConsoleWarn(...args);
  }
};

after(() => {
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
  if (unexpectedErrors.length > 0) {
    throw new Error(
      `Unexpected console.error output:\n${unexpectedErrors
        .map((message) => `- ${message}`)
        .join("\n")}`,
    );
  }
});
