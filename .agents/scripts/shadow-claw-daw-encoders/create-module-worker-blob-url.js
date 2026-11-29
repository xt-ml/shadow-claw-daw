/**
 * Creates a same-origin module Worker blob URL that dynamically imports the remote worker URL.
 *
 * @param {string} workerModuleUrl
 * @returns {string}
 */
export function createModuleWorkerBlobUrl(workerModuleUrl) {
  const source = `import ${JSON.stringify(workerModuleUrl)};\n`;
  return URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
}
