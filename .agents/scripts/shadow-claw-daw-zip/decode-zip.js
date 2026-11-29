/**
 * Decodes a standard ZIP archive into an array of file entries.
 *
 * @param {ArrayBuffer | Uint8Array} input
 * @returns {Promise<Array<{ name: string, data: Uint8Array }>>}
 */
export async function decodeZip(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Scan backwards for End of Central Directory signature (0x06054b50)
  let eocdOffset = -1;
  const maxSearch = Math.min(bytes.byteLength, 65557);
  for (let i = bytes.byteLength - 22; i >= bytes.byteLength - maxSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error(
      "Invalid ZIP archive: End of Central Directory record not found",
    );
  }

  const numEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const decoder = new TextDecoder("utf-8");
  /** @type {Array<{ name: string, data: Uint8Array }>} */
  const entries = [];
  let currCd = cdOffset;

  for (let idx = 0; idx < numEntries; idx++) {
    if (view.getUint32(currCd, true) !== 0x02014b50) {
      throw new Error(`Corrupt ZIP archive at central directory entry #${idx}`);
    }

    const compressionMethod = view.getUint16(currCd + 10, true);
    const compressedSize = view.getUint32(currCd + 20, true);
    const fileNameLength = view.getUint16(currCd + 28, true);
    const extraLength = view.getUint16(currCd + 30, true);
    const commentLength = view.getUint16(currCd + 32, true);
    const localHeaderOffset = view.getUint32(currCd + 42, true);

    const nameBytes = bytes.subarray(currCd + 46, currCd + 46 + fileNameLength);
    const name = decoder.decode(nameBytes);

    // Read payload from local file header
    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      throw new Error(`Corrupt ZIP local header for entry "${name}"`);
    }

    const localFileNameLength = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLength = view.getUint16(localHeaderOffset + 28, true);
    const dataOffset =
      localHeaderOffset + 30 + localFileNameLength + localExtraLength;
    const rawData = bytes.subarray(dataOffset, dataOffset + compressedSize);

    /** @type {Uint8Array} */
    let finalData;
    if (compressionMethod === 0) {
      // STORE: uncompressed
      finalData = rawData.slice();
    } else if (compressionMethod === 8) {
      // DEFLATE: decompress via DecompressionStream
      if (typeof DecompressionStream !== "undefined") {
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(/** @type {BufferSource} */ (rawData));
        writer.close();

        /** @type {Uint8Array[]} */
        const chunks = [];
        const reader = ds.readable.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
        }

        const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
        finalData = new Uint8Array(totalLen);
        let offset = 0;
        for (const chunk of chunks) {
          finalData.set(chunk, offset);
          offset += chunk.byteLength;
        }
      } else {
        throw new Error(
          `DecompressionStream is unsupported in this environment to decompress entry "${name}"`,
        );
      }
    } else {
      throw new Error(
        `Unsupported compression method: ${compressionMethod} in entry "${name}"`,
      );
    }

    // Skip directories ending in '/'
    if (!name.endsWith("/")) {
      entries.push({ name, data: finalData });
    }

    currCd += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}
