/** @import { ZipEntryInput } from "../types.js" */
import { encodeZip } from "./encode-zip.js";

/**
 * Creates an openDAW-compatible ResourcePacker interface.
 *
 * @returns {{
 *   write: (path: string, data: Uint8Array | ArrayBuffer | string) => { path: string, external: boolean },
 *   toZip: () => ArrayBuffer
 * }}
 */
export function createResourcePacker() {
  /** @type {ZipEntryInput[]} */
  const files = [];
  return {
    write(path, data) {
      files.push({ name: path.replace(/\\/g, "/"), data });
      return { path, external: false };
    },
    toZip() {
      return encodeZip(files);
    },
  };
}
