import { installPageSwipeGuard as installSharedPageSwipeGuard } from "shadow-claw/utils/page-swipe-guard";

/**
 * Installs the shared page swipe guard on a DAW host element.
 *
 * @param {Element | null | undefined} host
 * @returns {() => void} Cleanup callback restoring prior swipe-guard attributes.
 */
export function installPageSwipeGuard(host) {
  return installSharedPageSwipeGuard(host, {
    extraSelectors: [".scdaw-workbench-page"],
  });
}
