/**
 * Extracts audio File objects from a drag-and-drop DataTransfer payload.
 *
 * @param {DataTransfer | { files?: FileList | File[] } | null | undefined} dataTransfer
 * @returns {File[]}
 */
export function extractDroppedAudioFiles(dataTransfer) {
  const rawFiles = dataTransfer?.files ? Array.from(dataTransfer.files) : [];
  return rawFiles.filter((file) => {
    const type = String(file?.type || "").toLowerCase();
    const name = String(file?.name || "");
    if (type.startsWith("audio/") || type === "application/ogg") return true;
    return /\.(wav|wave|mp3|ogg|flac|m4a|aac|webm)$/i.test(name);
  });
}
