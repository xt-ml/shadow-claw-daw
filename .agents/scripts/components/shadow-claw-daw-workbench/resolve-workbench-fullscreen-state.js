import { resolveWorkbenchFullscreenState as resolveSharedWorkbenchFullscreenState } from "shadow-claw/utils/workbench-fullscreen";

/**
 * Resolves fullscreen state and UI attributes for workbench button and container.
 *
 * @param {boolean} isFullscreen - Current or requested fullscreen state
 * @returns {{
 *   isFullscreen: boolean,
 *   ariaLabel: string,
 *   ariaPressed: "true" | "false",
 *   title: string,
 *   btnText: string,
 *   btnIcon: string,
 *   btnClass: string,
 *   hostClass: string,
 * }}
 */
export function resolveWorkbenchFullscreenState(isFullscreen) {
  const shared = resolveSharedWorkbenchFullscreenState(isFullscreen, {
    studioName: "DAW",
    hostClass: "scdaw-workbench--fullscreen",
  });
  return {
    ...shared,
    hostClass: shared.isFullscreen ? "scdaw-workbench--fullscreen" : "",
    btnClass: shared.isFullscreen
      ? "scdaw-workbench__btn btn btn-icon scdaw-workbench__btn--fullscreen scdaw-workbench__btn--active btn-primary"
      : "scdaw-workbench__btn btn btn-icon scdaw-workbench__btn--fullscreen",
  };
}
