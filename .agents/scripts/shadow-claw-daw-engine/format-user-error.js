/**
 * Formats an error or DOMException into a user-friendly message with optional context.
 *
 * @param {unknown} err - Caught error value or Error instance
 * @param {string} [context=""] - Optional operation prefix (e.g., "Recording failed")
 * @returns {string} Human-readable error message
 */
export function formatUserError(err, context = "") {
  const errObj =
    /** @type {{ name?: unknown, message?: unknown } | null | undefined} */ (
      err
    );
  const name = String(errObj?.name || "");
  const rawMsg = String(
    errObj?.message || err || "An unexpected error occurred",
  );
  let friendly = rawMsg;

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    /requested device not found/i.test(rawMsg)
  ) {
    friendly =
      "No microphone or audio input device was found. Connect an audio input device and try again.";
  } else if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    /permission denied/i.test(rawMsg)
  ) {
    friendly =
      "Microphone permission was denied. Allow audio input access in your browser settings and try again.";
  } else if (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    /could not start audio source/i.test(rawMsg)
  ) {
    friendly =
      "Audio input device is busy or unavailable. Close other apps using the microphone and retry.";
  } else if (name === "OverconstrainedError") {
    friendly =
      "Audio input device does not meet the requested recording constraints.";
  } else if (name === "SecurityError") {
    friendly =
      "Audio recording requires a secure (HTTPS or localhost) context.";
  }

  const prefix = String(context || "").trim();
  if (prefix && !friendly.toLowerCase().startsWith(prefix.toLowerCase())) {
    return `${prefix}: ${friendly}`;
  }
  return friendly;
}
