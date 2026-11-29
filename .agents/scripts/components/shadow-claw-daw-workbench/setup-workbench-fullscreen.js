import { setupWorkbenchFullscreen as setupSharedWorkbenchFullscreen } from "shadow-claw/utils/workbench-fullscreen";

/**
 * Toggles fullscreen mode for the DAW workbench and host page container.
 * Delegates fullscreen orchestration to `shadow-claw/utils/workbench-fullscreen`.
 *
 * @param {object} options
 * @param {HTMLElement | null} options.workbenchEl
 * @param {HTMLElement | null} options.fullscreenBtn
 * @param {HTMLElement | null} [options.pageEl]
 * @param {Window | null} [options.windowObj]
 * @param {Document | null} [options.documentObj]
 * @param {(active: boolean) => void} [options.onStateChange]
 * @returns {{ toggle: (force?: boolean) => void, dispose: () => void }}
 */
export function setupWorkbenchFullscreen({
  workbenchEl,
  fullscreenBtn,
  pageEl,
  windowObj = typeof window !== "undefined" ? window : null,
  documentObj = typeof document !== "undefined" ? document : null,
  onStateChange,
}) {
  return setupSharedWorkbenchFullscreen({
    workbenchEl,
    fullscreenBtn,
    pageEl,
    studioName: "DAW",
    workbenchClass: "scdaw-workbench--fullscreen",
    pageClass: "scdaw-workbench-page--fullscreen",
    activeBtnClass: "scdaw-workbench__btn--active",
    labelSelector: ".scdaw-workbench__fullscreen-label",
    iconSelector: ".scdaw-workbench__fullscreen-icon",
    enterIconSelector: "__scdaw_none__",
    windowObj,
    documentObj,
    onStateChange,
  });
}
