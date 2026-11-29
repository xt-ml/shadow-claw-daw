import { formatUserError } from "../../shadow-claw-daw-engine/format-user-error.js";

/**
 * Format an audio/recording error into user-facing modal dialog copy.
 * @param {unknown} err
 * @param {string} [context="Recording"]
 * @returns {{ title: string, message: string, hint: string }}
 */
export function formatRecordingErrorDialog(err, context = "Recording") {
  const name =
    err && typeof err === "object" && "name" in err
      ? String(err.name || "")
      : "";
  const message = formatUserError(err, context);
  let hint = "";
  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    /no microphone|requested device not found/i.test(message)
  ) {
    hint =
      "Tip: Connect or select an audio input microphone, or import/generate audio clips in the 🌊 Audio Wave Editor.";
  } else if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    hint =
      "Tip: Click the camera/microphone icon in your browser address bar to allow microphone access.";
  } else if (name === "NotReadableError" || name === "TrackStartError") {
    hint =
      "Tip: Close other applications or browser tabs currently capturing your microphone.";
  }
  return {
    title: `${context || "Audio"} Error`,
    message,
    hint,
  };
}
