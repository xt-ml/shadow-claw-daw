/**
 * Creates an openDAW-compatible ResourceProvider interface from decoded ZIP entries.
 *
 * @param {Array<{ name: string, data: Uint8Array }>} entries
 * @returns {{
 *   fromPath: (path: string) => { path: string, name: string, buffer: ArrayBufferLike },
 *   has: (path: string) => boolean,
 *   list: () => string[]
 * }}
 */
export function createResourceProvider(entries) {
  /** @type {Map<string, { name: string, data: Uint8Array }>} */
  const map = new Map();
  for (const entry of entries) {
    const cleanPath = entry.name.replace(/\\/g, "/");
    map.set(cleanPath, entry);
  }

  return {
    fromPath(path) {
      const clean = path.replace(/\\/g, "/");
      const found = map.get(clean);
      if (!found) {
        throw new Error(`Resource not found: ${path}`);
      }
      return {
        path: clean,
        name: clean.split("/").pop() || clean,
        buffer: found.data.buffer.slice(
          found.data.byteOffset,
          found.data.byteOffset + found.data.byteLength,
        ),
      };
    },
    has(path) {
      return map.has(path.replace(/\\/g, "/"));
    },
    list() {
      return Array.from(map.keys());
    },
  };
}
