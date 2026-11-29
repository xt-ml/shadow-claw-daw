/**
 * Formats the retroactive MIDI capture button label, active state, and tooltip.
 *
 * @param {number} [captureCount=0]
 * @param {number} [recentlyCaptured=0]
 * @returns {{ label: string, active: boolean, hasNotes: boolean, title: string }}
 */
export function formatCaptureButtonState(
  captureCount = 0,
  recentlyCaptured = 0,
) {
  const rec = Math.max(0, Math.round(Number(recentlyCaptured) || 0));
  if (rec > 0) {
    return {
      label: `✓ Captured ${rec}`,
      active: true,
      hasNotes: false,
      title: `Captured ${rec} MIDI note${rec === 1 ? "" : "s"} onto the selected track`,
    };
  }
  const count = Math.max(0, Math.round(Number(captureCount) || 0));
  if (count > 0) {
    return {
      label: `⏺ Capture (${count})`,
      active: true,
      hasNotes: true,
      title: `Capture ${count} recently played MIDI note${count === 1 ? "" : "s"} onto the selected track`,
    };
  }
  return {
    label: "⏺ Capture",
    active: false,
    hasNotes: false,
    title:
      "Retroactive MIDI Capture — play notes first (MIDI or ⌨ Keys), then click to keep them",
  };
}
