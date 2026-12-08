import { encodeWav } from "../shadow-claw-daw/encode-wav.js";

/**
 * @typedef {object} AudioRecorderOptions
 * @property {AudioContext | null} [audioContext]
 * @property {AudioNode | null} [audioInputNode]
 * @property {number} [sampleRate]
 */

/**
 * @typedef {object} AudioRecorderStopResult
 * @property {ArrayBuffer} buffer
 * @property {Blob | null} blob
 * @property {number} durationSec
 * @property {number} sampleRate
 * @property {Float32Array} pcm
 */

/**
 * AudioRecorder captures live microphone/line-in audio via getUserMedia()
 * and accumulates PCM frames, encoding them into standard 16-bit WAV on stop.
 */
export class AudioRecorder {
  /**
   * Create an AudioRecorder instance.
   *
   * @param {AudioRecorderOptions} [options]
   */
  constructor({
    audioContext = null,
    audioInputNode = null,
    sampleRate = 44100,
  } = {}) {
    /** @type {AudioContext | null} */
    this._ctx = audioContext;
    /** @type {AudioNode | null} */
    this._audioInputNode = audioInputNode;
    /** @type {number} */
    this._sampleRate = sampleRate;
    /** @type {boolean} */
    this._recording = false;
    /** @type {MediaStream | null} */
    this._stream = null;
    /** @type {AudioNode | MediaStreamAudioSourceNode | null} */
    this._sourceNode = null;
    /** @type {boolean} */
    this._ownsStream = false;
    /** @type {boolean} */
    this._ownsSourceNode = false;
    /** @type {ScriptProcessorNode | null} */
    this._processorNode = null;
    /** @type {Float32Array[]} */
    this._chunks = [];
    /** @type {number} */
    this._totalSamples = 0;
  }

  /**
   * Check if currently recording.
   * @returns {boolean}
   */
  isRecording() {
    return this._recording;
  }

  /**
   * Start recording from a MediaStream or request microphone access.
   *
   * @param {MediaStream | null} [stream=null] - Optional active MediaStream
   * @returns {Promise<void>}
   */
  async start(stream = null) {
    if (this._recording) {
      throw new Error("AudioRecorder is already recording");
    }

    if (!this._audioInputNode && !stream) {
      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function"
      ) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } else {
        throw new Error("getUserMedia is not supported in this environment");
      }
    }

    this._stream = stream;
    this._ownsStream = !this._audioInputNode && Boolean(stream);
    this._chunks = [];
    this._totalSamples = 0;

    // Resolve or create AudioContext
    if (!this._ctx && typeof AudioContext !== "undefined") {
      this._ctx = new AudioContext({ sampleRate: this._sampleRate });
    }
    if (this._ctx && typeof this._ctx.resume === "function") {
      await this._ctx.resume();
    }

    const currentSampleRate = this._ctx
      ? this._ctx.sampleRate
      : this._sampleRate;
    this._sampleRate = currentSampleRate;

    if (this._ctx) {
      this._sourceNode = this._audioInputNode;
      if (
        !this._sourceNode &&
        this._stream &&
        typeof this._ctx.createMediaStreamSource === "function"
      ) {
        this._sourceNode = this._ctx.createMediaStreamSource(this._stream);
        this._ownsSourceNode = true;
      }

      // ScriptProcessor / AudioWorklet for PCM accumulation
      if (
        this._sourceNode &&
        typeof this._ctx.createScriptProcessor === "function"
      ) {
        this._processorNode = this._ctx.createScriptProcessor(4096, 1, 1);
        this._processorNode.onaudioprocess = (e) => {
          if (!this._recording) return;
          const input = e.inputBuffer.getChannelData(0);
          this.recordChunk(input);
        };
        this._sourceNode.connect(this._processorNode);
        if (this._ctx.destination) {
          // Connect to destination to keep processor alive, but through a mute gain
          const mute = this._ctx.createGain();
          mute.gain.setValueAtTime(0, this._ctx.currentTime);
          this._processorNode.connect(mute);
          mute.connect(this._ctx.destination);
        }
      }
    }

    this._recording = true;
  }

  /**
   * Append a raw PCM chunk to internal buffer.
   *
   * @param {Float32Array | number[]} pcmChunk
   * @returns {void}
   */
  recordChunk(pcmChunk) {
    if (!this._recording) return;
    const copy = new Float32Array(pcmChunk);
    this._chunks.push(copy);
    this._totalSamples += copy.length;
  }

  /**
   * Stop recording, release media streams, and encode accumulated PCM into WAV.
   *
   * @returns {Promise<AudioRecorderStopResult>}
   */
  async stop() {
    if (!this._recording) {
      return {
        buffer: new ArrayBuffer(0),
        blob: null,
        durationSec: 0,
        sampleRate: this._sampleRate,
        pcm: new Float32Array(0),
      };
    }

    this._recording = false;

    // Disconnect audio nodes
    if (this._processorNode) {
      if (typeof this._processorNode.disconnect === "function") {
        this._processorNode.disconnect();
      }
      this._processorNode.onaudioprocess = null;
      this._processorNode = null;
    }
    if (this._sourceNode) {
      if (
        this._ownsSourceNode &&
        typeof this._sourceNode.disconnect === "function"
      ) {
        this._sourceNode.disconnect();
      }
      this._ownsSourceNode = false;
      this._sourceNode = null;
    }

    // Stop all media tracks
    if (
      this._ownsStream &&
      this._stream &&
      typeof this._stream.getAudioTracks === "function"
    ) {
      for (const track of this._stream.getAudioTracks()) {
        if (typeof track.stop === "function") {
          track.stop();
        }
      }
    }
    this._ownsStream = false;
    this._stream = null;

    // Merge accumulated PCM chunks
    const mergedPcm = new Float32Array(this._totalSamples);
    let offset = 0;
    for (const chunk of this._chunks) {
      mergedPcm.set(chunk, offset);
      offset += chunk.length;
    }
    this._chunks = [];

    // Encode to 16-bit standard WAV
    const wavBuffer = encodeWav([mergedPcm], this._sampleRate, {
      bitDepth: 16,
    });
    const durationSec = mergedPcm.length / this._sampleRate;

    /** @type {Blob | null} */
    let blob = null;
    if (typeof Blob !== "undefined") {
      blob = new Blob([wavBuffer], { type: "audio/wav" });
    }

    return {
      buffer: wavBuffer,
      blob,
      durationSec,
      sampleRate: this._sampleRate,
      pcm: mergedPcm,
    };
  }
}
