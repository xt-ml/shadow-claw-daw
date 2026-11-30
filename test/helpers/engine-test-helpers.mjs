import {
  FakeAudioContext,
  FakeOfflineAudioContext,
} from "./fake-audio-context.mjs";

export async function withGlobals(overrides, fn) {
  const saved = new Map();
  for (const key of Object.keys(overrides)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    if (overrides[key] === undefined) {
      delete globalThis[key];
    } else {
      Object.defineProperty(globalThis, key, {
        value: overrides[key],
        configurable: true,
        writable: true,
      });
    }
  }
  try {
    return await fn();
  } finally {
    for (const [key, desc] of saved.entries()) {
      if (desc === undefined) {
        delete globalThis[key];
      } else {
        Object.defineProperty(globalThis, key, desc);
      }
    }
  }
}

export function createMockOpfs() {
  const makeDir = () => {
    const dirs = new Map();
    const files = new Map();
    return {
      kind: "directory",
      async getDirectoryHandle(name, opts = {}) {
        if (!dirs.has(name)) {
          if (opts.create) dirs.set(name, makeDir());
          else
            throw Object.assign(new Error(`NotFound: ${name}`), {
              name: "NotFoundError",
            });
        }
        return dirs.get(name);
      },
      async getFileHandle(name, opts = {}) {
        if (!files.has(name)) {
          if (opts.create) {
            files.set(name, { data: new Uint8Array(0) });
          } else {
            throw Object.assign(new Error(`NotFound: ${name}`), {
              name: "NotFoundError",
            });
          }
        }
        const entry = files.get(name);
        return {
          kind: "file",
          name,
          async createWritable() {
            return {
              async write(chunk) {
                if (typeof chunk === "string") {
                  entry.data = new TextEncoder().encode(chunk);
                } else if (chunk instanceof ArrayBuffer) {
                  entry.data = new Uint8Array(chunk.slice(0));
                } else if (ArrayBuffer.isView(chunk)) {
                  entry.data = new Uint8Array(
                    chunk.buffer.slice(
                      chunk.byteOffset,
                      chunk.byteOffset + chunk.byteLength,
                    ),
                  );
                }
              },
              async close() {},
            };
          },
          async getFile() {
            const bytes = entry.data;
            return {
              name,
              size: bytes.byteLength,
              lastModified: Date.now(),
              async arrayBuffer() {
                return bytes.buffer.slice(
                  bytes.byteOffset,
                  bytes.byteOffset + bytes.byteLength,
                );
              },
              async text() {
                return new TextDecoder().decode(bytes);
              },
            };
          },
        };
      },
      async *entries() {
        for (const [k, d] of dirs.entries()) yield [k, { ...d, name: k }];
        for (const [k] of files.entries()) {
          yield [k, await this.getFileHandle(k)];
        }
      },
      async *values() {
        for (const [, v] of await collectAsync(this.entries())) yield v;
      },
    };
  };
  return makeDir();
}

async function collectAsync(iter) {
  const out = [];
  for await (const item of iter) out.push(item);
  return out;
}

export function createMockDocument() {
  const clicked = [];
  return {
    clicked,
    body: {
      appendChild() {},
      removeChild() {},
    },
    createElement(tag) {
      const el = {
        tagName: tag.toUpperCase(),
        href: "",
        download: "",
        click() {
          clicked.push({ href: this.href, download: this.download });
        },
      };
      return el;
    },
  };
}

export class FakeScriptProcessorAudioContext extends FakeAudioContext {
  constructor(opts) {
    super(opts);
    this.processors = [];
  }
  createScriptProcessor() {
    const proc = {
      onaudioprocess: null,
      outputs: [],
      connect(dest) {
        this.outputs.push(dest);
        return dest;
      },
      disconnect() {
        this.outputs = [];
      },
    };
    this.processors.push(proc);
    return proc;
  }
}

export class LoudOfflineAudioContext extends FakeOfflineAudioContext {
  async startRendering() {
    const buf = this.createBuffer(this.channels, this.length, this.sampleRate);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    for (let i = 0; i < L.length; i++) {
      const v = Math.sin((2 * Math.PI * 440 * i) / this.sampleRate) * 0.5;
      L[i] = v;
      R[i] = v * 0.8;
    }
    return buf;
  }
}

export function buildPcmWav({
  sampleRate = 8000,
  channels = 1,
  bitDepth = 16,
  audioFormat = 1,
  samples = [0.5, -0.5, 0.25, -0.25],
}) {
  const bytesPerSample = bitDepth / 8;
  const dataSize = samples.length * channels * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, audioFormat, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  let pos = 44;
  for (let i = 0; i < samples.length; i++) {
    for (let ch = 0; ch < channels; ch++) {
      const s = samples[i];
      if (bitDepth === 8) {
        view.setUint8(pos, Math.round(s * 127 + 128));
      } else if (bitDepth === 16) {
        view.setInt16(pos, Math.round(s * 32767), true);
      } else if (bitDepth === 24) {
        let v = Math.round(s * 8388607);
        if (v < 0) v += 0x1000000;
        view.setUint8(pos, v & 0xff);
        view.setUint8(pos + 1, (v >> 8) & 0xff);
        view.setUint8(pos + 2, (v >> 16) & 0xff);
      } else if (bitDepth === 32 && audioFormat === 3) {
        view.setFloat32(pos, s, true);
      } else if (bitDepth === 32) {
        view.setInt32(pos, Math.round(s * 2147483647), true);
      }
      pos += bytesPerSample;
    }
  }
  return buf;
}
