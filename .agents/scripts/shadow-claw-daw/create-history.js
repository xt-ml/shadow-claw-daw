/**
 * Creates a bounded snapshot undo history stack.
 *
 * @template [T=any]
 * @param {number} [limit=50]
 * @returns {{
 *   push: (snapshot: T) => void,
 *   undo: () => T | null,
 *   canUndo: () => boolean,
 *   clear: () => void,
 *   size: () => number
 * }}
 */
export function createHistory(limit = 50) {
  /** @type {T[]} */
  const stack = [];

  return {
    push(snapshot) {
      stack.push(structuredClone(snapshot));
      if (stack.length > limit) {
        stack.shift();
      }
    },
    undo() {
      if (stack.length > 0) {
        return stack.pop() ?? null;
      }
      return null;
    },
    canUndo() {
      return stack.length > 0;
    },
    clear() {
      stack.length = 0;
    },
    size() {
      return stack.length;
    },
  };
}
