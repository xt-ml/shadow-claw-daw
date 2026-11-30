import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildFfmpegAudioArgs } from "./build-ffmpeg-audio-args.js";
import { createModuleWorkerBlobUrl } from "./create-module-worker-blob-url.js";
import { loadFfmpegInstance } from "./load-ffmpeg-instance.js";
import { toUint8Array } from "./to-uint8-array.js";
import { transcodeWavWithFfmpeg } from "./transcode-wav-with-ffmpeg.js";

describe("shadow-claw-daw-encoders", () => {
  it("covers toUint8Array, createModuleWorkerBlobUrl, loadFfmpegInstance, buildFfmpegAudioArgs, transcodeWavWithFfmpeg", async () => {
    const ab = new ArrayBuffer(4);
    assert.equal(toUint8Array(ab).byteLength, 4);
    assert.equal(toUint8Array(new Int16Array(ab)).byteLength, 4);
    assert.throws(() => toUint8Array("bad"));

    const blobUrl = createModuleWorkerBlobUrl("https://example.test/worker.js");
    assert.ok(blobUrl.startsWith("blob:"));
    URL.revokeObjectURL(blobUrl);

    // loadFfmpegInstance with default revokeBlobUrl and custom importFfmpeg
    const loaded = await loadFfmpegInstance({
      importFfmpeg: async () => ({
        FFmpeg: class FakeFFmpeg {
          async load() {}
        },
      }),
    });
    assert.ok(loaded);

    // buildFfmpegAudioArgs all formats including wav fallback
    for (const fmt of ["mp3", "ogg", "opus", "flac", "m4a", "wav"]) {
      const args = buildFfmpegAudioArgs({
        format: fmt,
        bitrateKbps: 0,
        channels: 0,
        sampleRate: 0,
      });
      assert.ok(Array.isArray(args));
    }

    // transcodeWavWithFfmpeg native wav + mocked ffmpeg with logs & non-zero exit
    const wavRes = await transcodeWavWithFfmpeg(new Uint8Array([1, 2, 3, 4]), {
      format: "wav",
      onProgress: () => {},
    });
    assert.equal(wavRes.engineUsed, "native");

    await assert.rejects(() =>
      transcodeWavWithFfmpeg(new Uint8Array([1, 2, 3, 4]), {
        format: "mp3",
        ffmpegLoader: async () => {
          let logFn = null;
          return {
            on(_ev, fn) {
              logFn = fn;
            },
            off() {},
            async writeFile() {},
            async exec() {
              for (let i = 0; i < 10; i++) logFn?.({ message: `line ${i}` });
              return 1;
            },
            async deleteFile() {
              throw new Error("ignore");
            },
          };
        },
      }),
    );
  });

  it("covers defaultFfmpegLoader rejection and non-zero exit without logTail", async () => {
    await assert.rejects(() =>
      transcodeWavWithFfmpeg(new Uint8Array([1, 2, 3, 4]), { format: "mp3" }),
    );
    await assert.rejects(() =>
      transcodeWavWithFfmpeg(new Uint8Array([1, 2, 3, 4]), {
        format: "mp3",
        ffmpegLoader: async () => ({
          async writeFile() {},
          async exec() {
            return 2; // non-zero without logTail
          },
        }),
      }),
    );
  });
});
