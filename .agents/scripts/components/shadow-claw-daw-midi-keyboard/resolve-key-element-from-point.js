/**
 * Resolves the piano key element at a given viewport coordinate inside a root node.
 *
 * @param {Document | ShadowRoot | { elementFromPoint?: (x: number, y: number) => Element | null, contains?: (node: Node | null) => boolean } | null | undefined} root
 * @param {number} clientX
 * @param {number} clientY
 * @param {string} [selector]
 * @returns {HTMLElement | null}
 */
export function resolveKeyElementFromPoint(
  root,
  clientX,
  clientY,
  selector = ".piano-key",
) {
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
    el?.closest?.(selector) || null
  );
  if (!keyEl) return null;
  if (typeof root.contains === "function" && !root.contains(keyEl)) {
    return null;
  }
  return keyEl;
}
