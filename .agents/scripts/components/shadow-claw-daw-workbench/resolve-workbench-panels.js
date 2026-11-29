/**
 * Resolves normalized workbench panel visibility, editor mode, and CSS grid columns.
 *
 * @param {boolean} showBrowser
 * @param {boolean} showMixer
 * @param {string} editorMode
 * @returns {{ showBrowser: boolean, showMixer: boolean, editorMode: "piano-roll" | "step-sequencer" | "synth" | "audio", gridColumns: string }}
 */
export function resolveWorkbenchPanels(showBrowser, showMixer, editorMode) {
  return {
    showBrowser: Boolean(showBrowser),
    showMixer: Boolean(showMixer),
    editorMode:
      editorMode === "step-sequencer"
        ? "step-sequencer"
        : editorMode === "synth"
          ? "synth"
          : editorMode === "audio"
            ? "audio"
            : "piano-roll",
    gridColumns:
      showBrowser && showMixer
        ? "240px 1fr 280px"
        : showBrowser
          ? "240px 1fr"
          : showMixer
            ? "1fr 280px"
            : "1fr",
  };
}
