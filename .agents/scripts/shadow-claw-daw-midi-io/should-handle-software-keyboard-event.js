/**
 * @typedef {object} KeyboardEventLike
 * @property {boolean} [defaultPrevented]
 * @property {boolean} [isComposing]
 * @property {number} [keyCode]
 * @property {boolean} [ctrlKey]
 * @property {boolean} [metaKey]
 * @property {boolean} [altKey]
 * @property {() => any[]} [composedPath]
 * @property {any} [target]
 */

/**
 * Determines whether a DOM keyboard event should trigger the software MIDI QWERTY input,
 * ignoring modified shortcuts, IME composition, and focus inside text/dialog elements.
 *
 * @param {KeyboardEvent | KeyboardEventLike | null | undefined} event - Keyboard event to inspect
 * @returns {boolean} True if software MIDI input should process the event
 */
export function shouldHandleSoftwareKeyboardEvent(event) {
  if (!event || event.defaultPrevented || event.isComposing) return false;
  if (event.keyCode === 229) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;

  const path =
    typeof event.composedPath === "function"
      ? event.composedPath()
      : [event.target];

  for (const node of path) {
    if (!node) continue;
    const tag =
      typeof node.tagName === "string" ? node.tagName.toUpperCase() : "";
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      tag === "DIALOG"
    ) {
      return false;
    }
    if (node.isContentEditable === true) return false;
    if (typeof node.getAttribute === "function") {
      const ce = node.getAttribute("contenteditable");
      if (ce === "" || ce === "true" || ce === "plaintext-only") {
        return false;
      }
    }
  }
  return true;
}
