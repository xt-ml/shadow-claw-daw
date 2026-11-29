/**
 * Resolves the `.pr-key[data-pitch]` element at a viewport coordinate within the editor root.
 *
 * @param {Document | ShadowRoot | { elementFromPoint?: (x: number, y: number) => Element | null, contains?: (node: Node | null) => boolean } | null | undefined} root
 * @param {number} clientX
 * @param {number} clientY
 * @returns {HTMLElement | null}
 */
export function resolvePianoRollKeyFromPoint(root, clientX, clientY) {
  if (!root || !Number.isFinite(clientX) || !Number.isFinite(clientY)) {
    return null;
  }
  const el =
    typeof root.elementFromPoint === "function"
      ? root.elementFromPoint(clientX, clientY)
      : typeof document !== "undefined" &&
          typeof document.elementFromPoint === "function"
        ? document.elementFromPoint(clientX, clientY)
        : null;
  const keyEl = /** @type {HTMLElement | null} */ (
    el?.closest?.(".pr-key[data-pitch]") || null
  );
  if (!keyEl) return null;
  if (typeof root.contains === "function" && !root.contains(keyEl)) {
    return null;
  }
  return keyEl;
}
