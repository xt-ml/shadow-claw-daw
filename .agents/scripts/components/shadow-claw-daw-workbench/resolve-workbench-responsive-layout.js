/**
 * Resolved responsive layout metrics for the workbench dock grid.
 *
 * @typedef {object} ResolvedWorkbenchLayout
 * @property {boolean} isMobile
 * @property {boolean} isTablet
 * @property {boolean} isDesktop
 * @property {boolean} isFullWidth
 * @property {string} activeFocus
 * @property {boolean} showResizeHandles
 * @property {boolean} showBrowserHandle
 * @property {boolean} showMixerHandle
 * @property {string} gridTemplateColumns
 * @property {boolean} showBrowser
 * @property {boolean} showMixer
 */

/**
 * Computes responsive breakpoints, dock visibility, and grid template columns for the workbench.
 *
 * @param {object} [options={}]
 * @param {number} [options.containerWidth=1200]
 * @param {string} [options.viewMode="studio"]
 * @param {boolean} [options.showBrowser=false]
 * @param {boolean} [options.showMixer=false]
 * @param {number} [options.browserWidth=220]
 * @param {number} [options.mixerWidth=300]
 * @returns {ResolvedWorkbenchLayout}
 */
export function resolveWorkbenchResponsiveLayout({
  containerWidth = 1200,
  viewMode = "studio", // "studio" | "browser-full" | "piano-roll-full" | "sequencer-full" | "synth-full" | "mixer-full"
  showBrowser = false,
  showMixer = false,
  browserWidth = 220,
  mixerWidth = 300,
} = {}) {
  const isMobile = containerWidth < 640;
  const isTablet = containerWidth >= 640 && containerWidth < 1024;
  const isDesktop = containerWidth >= 1024;

  const isFullWidth =
    viewMode === "browser-full" ||
    viewMode === "piano-roll-full" ||
    viewMode === "sequencer-full" ||
    viewMode === "synth-full" ||
    viewMode === "audio-full" ||
    viewMode === "mixer-full";

  let activeFocus = "studio";
  if (viewMode === "browser-full") activeFocus = "browser";
  else if (viewMode === "piano-roll-full") activeFocus = "piano-roll";
  else if (viewMode === "sequencer-full") activeFocus = "sequencer";
  else if (viewMode === "synth-full") activeFocus = "synth";
  else if (viewMode === "audio-full") activeFocus = "audio";
  else if (viewMode === "mixer-full") activeFocus = "mixer";

  if (isFullWidth || isMobile) {
    return {
      isMobile,
      isTablet,
      isDesktop,
      isFullWidth,
      activeFocus,
      showResizeHandles: false,
      showBrowserHandle: false,
      showMixerHandle: false,
      gridTemplateColumns: "1fr",
      showBrowser: viewMode === "browser-full",
      showMixer: false,
    };
  }

  // Multi-pane Studio layout (>= 640px: Tablet & Desktop)
  const visibleBrowser = Boolean(showBrowser);
  const visibleMixer = Boolean(showMixer);
  let cols;
  let showBrowserHandle = false;
  let showMixerHandle = false;

  if (visibleBrowser && visibleMixer) {
    cols = `${browserWidth}px 8px 1fr 8px ${mixerWidth}px`;
    showBrowserHandle = true;
    showMixerHandle = true;
  } else if (visibleBrowser) {
    cols = `${browserWidth}px 8px 1fr`;
    showBrowserHandle = true;
  } else if (visibleMixer) {
    cols = `1fr 8px ${mixerWidth}px`;
    showMixerHandle = true;
  } else {
    cols = "1fr";
  }

  return {
    isMobile,
    isTablet,
    isDesktop,
    isFullWidth: false,
    activeFocus: "studio",
    showResizeHandles: showBrowserHandle || showMixerHandle,
    showBrowserHandle,
    showMixerHandle,
    gridTemplateColumns: cols,
    showBrowser: visibleBrowser,
    showMixer: visibleMixer,
  };
}
