/**
 * Plugin drag payload dropped onto the workbench.
 *
 * @typedef {object} DropPluginPayload
 * @property {string} [kind]
 * @property {string} [type]
 * @property {string} [id]
 * @property {string} [name]
 */

/**
 * Resolved drop action descriptor.
 *
 * @typedef {(
 *   | { action: "load_instrument", trackId: string | null, instrument: string | undefined }
 *   | { action: "apply_preset", trackId: string | null, preset: string | undefined }
 *   | { action: "add_fx", trackId: string | null, fx: DropPluginPayload }
 *   | { action: "apply_plugin", trackId: string | null, plugin: DropPluginPayload }
 *   | { action: "import_session", format: string }
 *   | { action: "import_track_midi", trackId: string, format: "midi" }
 *   | { action: "import_track_audio", trackId: string | null, format: "wav" }
 *   | { action: "none" }
 * )} DropActionResult
 */

/**
 * Resolves the appropriate DAW import or device action when a file or browser plugin is dropped.
 *
 * @param {object} [options={}]
 * @param {string | null} [options.targetTrackId=null]
 * @param {File | { name?: string } | null} [options.file=null]
 * @param {DropPluginPayload | null} [options.plugin=null]
 * @returns {DropActionResult}
 */
export function resolveDropAction({
  targetTrackId = null,
  file = null,
  plugin = null,
} = {}) {
  // 1. If a plugin was dragged from browser (application/x-scdaw-plugin)
  if (plugin && typeof plugin === "object") {
    if (plugin.kind === "instrument") {
      return {
        action: "load_instrument",
        trackId: targetTrackId,
        instrument: plugin.type || plugin.id,
      };
    }
    if (plugin.kind === "preset") {
      return {
        action: "apply_preset",
        trackId: targetTrackId,
        preset: plugin.id || plugin.name,
      };
    }
    if (
      plugin.kind === "audio_fx" ||
      plugin.kind === "midi_fx" ||
      plugin.kind === "fx"
    ) {
      return {
        action: "add_fx",
        trackId: targetTrackId,
        fx: plugin,
      };
    }
    return {
      action: "apply_plugin",
      trackId: targetTrackId,
      plugin,
    };
  }

  // 2. If a file was dragged from OS
  if (file && typeof file === "object") {
    const name = String(file.name || "").toLowerCase();

    // Check extension
    if (name.endsWith(".dawproject")) {
      return { action: "import_session", format: "dawproject" };
    }
    if (name.endsWith(".scdaw.json") || name.endsWith(".json")) {
      return { action: "import_session", format: "scdaw-json" };
    }
    if (name.endsWith(".mid") || name.endsWith(".midi")) {
      if (targetTrackId) {
        return {
          action: "import_track_midi",
          trackId: targetTrackId,
          format: "midi",
        };
      }
      return { action: "import_session", format: "midi" };
    }
    if (
      name.endsWith(".wav") ||
      name.endsWith(".wave") ||
      name.endsWith(".mp3") ||
      name.endsWith(".ogg")
    ) {
      if (targetTrackId) {
        return {
          action: "import_track_audio",
          trackId: targetTrackId,
          format: "wav",
        };
      }
      return { action: "import_track_audio", trackId: null, format: "wav" };
    }

    return { action: "import_session", format: "unknown" };
  }

  return { action: "none" };
}
