/**
 * @typedef {object} WavHeaderInfo
 * @property {number} audioFormat
 * @property {number} numChannels
 * @property {number} sampleRate
 * @property {number} byteRate
 * @property {number} blockAlign
 * @property {number} bitsPerSample
 * @property {number} dataSize
 * @property {number} numFrames
 */

/**
 * Parses a RIFF/WAVE header and returns format and sample frame metadata.
 *
 * @param {ArrayBuffer | Uint8Array} buffer
 * @returns {WavHeaderInfo}
 */
export function decodeWavHeader(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  /**
   * @param {number} offset
   * @param {number} len
   * @returns {string}
   */
  const readString = (offset, len) => {
    let str = "";
    for (let i = 0; i < len; i++) {
      str += String.fromCharCode(view.getUint8(offset + i));
    }
    return str;
  };

  const riff = readString(0, 4);
  const wave = readString(8, 4);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("Invalid WAV format: Missing RIFF/WAVE header");
  }

  let offset = 12;
  let audioFormat = 1;
  let numChannels = 2;
  let sampleRate = 44100;
  let byteRate = 0;
  let blockAlign = 4;
  let bitsPerSample = 16;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = readString(offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === "fmt ") {
      audioFormat = view.getUint16(offset + 8, true);
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      byteRate = view.getUint32(offset + 16, true);
      blockAlign = view.getUint16(offset + 20, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (chunkId === "data") {
      dataSize = chunkSize;
      break;
    }

    offset += 8 + chunkSize;
  }

  const numFrames = blockAlign > 0 ? Math.floor(dataSize / blockAlign) : 0;

  return {
    audioFormat,
    numChannels,
    sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample,
    dataSize,
    numFrames,
  };
}
