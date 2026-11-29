/**
 * Button active/disabled state descriptor.
 *
 * @typedef {{ active: boolean, disabled: boolean }} WorkbenchButtonState
 */

/**
 * Resolves active, disabled, and visibility states for workbench toolbar buttons.
 *
 * @param {object} [options={}]
 * @param {string} [options.viewMode="studio"]
 * @param {boolean} [options.showBrowser=false]
 * @param {boolean} [options.showMixer=false]
 * @param {boolean} [options.isMobile=false]
 * @returns {{
 *   browser: WorkbenchButtonState & { visible: boolean },
 *   mixer: WorkbenchButtonState & { visible: boolean },
 *   studio: WorkbenchButtonState,
 *   browserFull: WorkbenchButtonState,
 *   pianoRollFull: WorkbenchButtonState,
 *   sequencerFull: WorkbenchButtonState,
 *   synthFull: WorkbenchButtonState,
 *   audioFull: WorkbenchButtonState,
 *   mixerFull: WorkbenchButtonState,
 * }}
 */
export function resolveWorkbenchButtonStates({
  viewMode = "studio",
  showBrowser = false,
  showMixer = false,
  isMobile = false,
} = {}) {
  const isStudio = viewMode === "studio";
  const canShowDocks = isStudio && !isMobile;

  const browserVisible = Boolean(canShowDocks && showBrowser);
  const mixerVisible = Boolean(canShowDocks && showMixer);

  return {
    browser: {
      active: browserVisible,
      disabled: !canShowDocks,
      visible: browserVisible,
    },
    mixer: {
      active: mixerVisible,
      disabled: !canShowDocks,
      visible: mixerVisible,
    },
    studio: {
      active: isStudio,
      disabled: false,
    },
    browserFull: {
      active: viewMode === "browser-full",
      disabled: false,
    },
    pianoRollFull: {
      active: viewMode === "piano-roll-full",
      disabled: false,
    },
    sequencerFull: {
      active: viewMode === "sequencer-full",
      disabled: false,
    },
    synthFull: {
      active: viewMode === "synth-full",
      disabled: false,
    },
    audioFull: {
      active: viewMode === "audio-full",
      disabled: false,
    },
    mixerFull: {
      active: viewMode === "mixer-full",
      disabled: false,
    },
  };
}
