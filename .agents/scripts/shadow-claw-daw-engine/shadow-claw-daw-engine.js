/** @import { Signal } from "shadow-claw/signals" */
/** @import {
 *   AudioContextLike,
 *   AudioExportFormat,
 *   DawAudioClip,
 *   DawEngineError,
 *   DawEngineState,
 *   DawFxDevice,
 *   DawNote,
 *   DawProject,
 *   DawTrack,
 *   DawTrackSend,
 *   VoiceHandle,
 *   WindowWithAudioVendors,
 * } from "../types.js" */
/** @import { CapturedMidiNoteEvent } from "../shadow-claw-daw-midi/resolve-captured-midi-notes.js" */
/** @import { MidiIoManager } from "../shadow-claw-daw-midi-io/midi-io-manager.js" */
import { AudioRecorder } from "../shadow-claw-daw-recorder/shadow-claw-daw-recorder.js";
import {
  DEFAULT_GROUP_ID,
  listConversations,
} from "shadow-claw/utils/workspace-fs";
import { MAX_BPM } from "../shadow-claw-daw-schema/max-bpm.js";
import { MIN_BPM } from "../shadow-claw-daw-schema/min-bpm.js";
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { State } from "shadow-claw/signals";
import { analyzeAudioBuffer } from "../shadow-claw-daw-dsp/analyze-audio-buffer.js";
import { applyCommand } from "../shadow-claw-daw/apply-command.js";
import { audibleLength } from "../shadow-claw-daw/audible-length.js";
import { automationValueAt } from "../shadow-claw-daw/automation-value-at.js";
import { buildTrackFxChain } from "../shadow-claw-daw-dsp/build-track-fx-chain.js";
import { captureNoiseProfile } from "../shadow-claw-daw-spectral-dsp/capture-noise-profile.js";
import { computeClipPlaybackParams } from "../shadow-claw-daw/compute-clip-playback-params.js";
import { computeEventsInRange } from "../shadow-claw-daw/compute-events-in-range.js";
import { computePowerSpectrum } from "../shadow-claw-daw-spectral-dsp/compute-power-spectrum.js";
import { computeProjectTotalPulses } from "../shadow-claw-daw/compute-project-total-pulses.js";
import { computeSpectrogram } from "../shadow-claw-daw-spectral-dsp/compute-spectrogram.js";
import { createHistory } from "../shadow-claw-daw/create-history.js";
import { createMidiIo } from "../shadow-claw-daw-midi-io/create-midi-io.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { decodeDawProject } from "../shadow-claw-daw-dawproject/decode-daw-project.js";
import { deserializeProject } from "../shadow-claw-daw/deserialize-project.js";
import { encodeDawProject } from "../shadow-claw-daw-dawproject/encode-daw-project.js";
import { encodeMidiFile } from "../shadow-claw-daw-midi/encode-midi-file.js";
import { encodeWav } from "../shadow-claw-daw/encode-wav.js";
import { encodeZip } from "../shadow-claw-daw-zip/encode-zip.js";
import { findBeatOnsets } from "../shadow-claw-daw-spectral-dsp/find-beat-onsets.js";
import { findClippingRegions } from "../shadow-claw-daw-spectral-dsp/find-clipping-regions.js";
import { findSilenceRegions } from "../shadow-claw-daw-spectral-dsp/find-silence-regions.js";
import { formatUserError } from "./format-user-error.js";
import { generateDtmfAudio } from "../shadow-claw-daw-audio-dsp/generate-dtmf-audio.js";
import { generateNoiseAudio } from "../shadow-claw-daw-audio-dsp/generate-noise-audio.js";
import { generateSilenceAudio } from "../shadow-claw-daw-audio-dsp/generate-silence-audio.js";
import { generateToneAudio } from "../shadow-claw-daw-audio-dsp/generate-tone-audio.js";
import { getBarTimeline } from "../shadow-claw-daw/get-bar-timeline.js";
import { listConversationFiles } from "../shadow-claw-daw-fs/list-conversation-files.js";
import { loadBundledSoundfontAsync } from "../shadow-claw-daw-soundfont/load-bundled-soundfont-async.js";
import { measureLufs } from "../shadow-claw-daw-audio-dsp/measure-lufs.js";
import { midiToProject } from "../shadow-claw-daw-midi/midi-to-project.js";
import { normalizeAudioExportFormat } from "../shadow-claw-daw-encoders/normalize-audio-export-format.js";
import { peakAndRms } from "../shadow-claw-daw/peak-and-rms.js";
import { processAudioChannels } from "../shadow-claw-daw-audio-dsp/process-audio-channels.js";
import { processMaximizer } from "../shadow-claw-daw-dsp/process-maximizer.js";
import { processStereoTool } from "../shadow-claw-daw-dsp/process-stereo-tool.js";
import { pulseToBarBeat } from "../shadow-claw-daw/pulse-to-bar-beat.js";
import { pulsesToSeconds } from "../shadow-claw-daw/pulses-to-seconds.js";
import { readConversationFile } from "../shadow-claw-daw-fs/read-conversation-file.js";
import { resolveCapturedMidiNotes } from "../shadow-claw-daw-midi/resolve-captured-midi-notes.js";
import { resolveTrackNotes } from "../shadow-claw-daw/resolve-track-notes.js";
import { scheduleClipGainAutomation } from "./schedule-clip-gain-automation.js";
import { secondsToPulses } from "../shadow-claw-daw/seconds-to-pulses.js";
import { serializeProject } from "../shadow-claw-daw/serialize-project.js";
import { transcodeWavWithFfmpeg } from "../shadow-claw-daw-encoders/transcode-wav-with-ffmpeg.js";
import { transformLiveMidiNote } from "../shadow-claw-daw-midi/transform-live-midi-note.js";
import { triggerInstrumentVoice } from "../shadow-claw-daw-instruments/trigger-instrument-voice.js";
import { validateProject } from "../shadow-claw-daw/validate-project.js";
import { writeConversationFile } from "../shadow-claw-daw-fs/write-conversation-file.js";

/**
 * @typedef {object} CachedSampleBuffer
 * @property {number} numberOfChannels
 * @property {number} length
 * @property {number} sampleRate
 * @property {number} duration
 * @property {(ch?: number) => Float32Array} getChannelData
 */

/**
 * @typedef {Omit<DawAudioClip, "sampleKey"> & {
 *   sampleKey?: string,
 *   sample?: string,
 *   muted?: boolean,
 * }} EngineAudioClip
 */

/**
 * @typedef {DawTrackSend & { level?: number }} EngineTrackSend
 */

/**
 * @typedef {object} EngineAutomationPoint
 * @property {number} [position]
 * @property {number} [time]
 * @property {number} value
 * @property {string} [curve]
 */

/**
 * @typedef {Omit<DawTrack, "audioClips" | "sends" | "automation"> & {
 *   type?: string,
 *   midiOutput?: { enabled?: boolean, deviceId?: string | null, channel?: number | string | null },
 *   audioClips?: EngineAudioClip[],
 *   sends?: EngineTrackSend[],
 *   automation?: Record<string, EngineAutomationPoint[]>,
 * }} EngineTrack
 */

/**
 * @typedef {Omit<DawProject, "tracks"> & {
 *   tracks: EngineTrack[],
 *   master: { volume: number, mute?: boolean, fx?: Array<DawFxDevice & { width?: number, pan?: number }> },
 * }} EngineProject
 */

/**
 * @typedef {VoiceHandle & {
 *   trackId?: string,
 *   onended?: (() => void) | null,
 *   disconnect?: () => void,
 *   stop: (when?: number) => void,
 *   setPitchBend?: (semitones: number, when?: number) => void,
 *   updateParams?: (params: Record<string, any>, when?: number) => void,
 * }} EngineVoiceHandle
 */

/**
 * @typedef {AudioBufferSourceNode & { trackId?: string }} TrackAudioBufferSourceNode
 */

/**
 * @typedef {object} TrackGraphNodes
 * @property {GainNode} gain
 * @property {AudioNode} input
 * @property {ReturnType<typeof buildTrackFxChain> | null} fxChain
 * @property {string} fxSig
 * @property {StereoPannerNode | null} panner
 * @property {AnalyserNode} analyser
 * @property {Map<string, { gainNode: GainNode }>} sends
 */

/**
 * @typedef {object} AudioEngineGraph
 * @property {GainNode} masterGain
 * @property {GainNode} master
 * @property {DynamicsCompressorNode} masterCompressor
 * @property {AnalyserNode} masterAnalyser
 * @property {Map<string, TrackGraphNodes>} tracks
 */

/**
 * @typedef {object} EngineHistory
 * @property {(snapshot: EngineProject) => void} push
 * @property {() => EngineProject | null} undo
 * @property {() => boolean} canUndo
 * @property {() => void} clear
 * @property {() => number} size
 */

/**
 * @typedef {object} SharedAudioBus
 * @property {string} [name]
 * @property {() => AudioNode | null} getInputNode
 * @property {() => AudioNode | null} getOutputNode
 */

/**
 * @typedef {object} SharedAudioHost
 * @property {(options?: { create?: boolean }) => AudioContext | null} getContext
 * @property {(name: string) => SharedAudioBus} getBus
 * @property {(options?: { create?: boolean }) => Promise<void> | void} resume
 * @property {(listener: (state: string) => void) => (() => void)} subscribe
 */

/**
 * @typedef {object} DawEngineOptions
 * @property {EngineProject} [project]
 * @property {AudioContext | null} [audioContext]
 * @property {SharedAudioHost | null} [audioHost]
 * @property {typeof AudioContext | null} [AudioContextClass]
 * @property {typeof OfflineAudioContext | null} [offlineAudioContextClass]
 */

/**
 * @typedef {CapturedMidiNoteEvent & { trackId: string }} EngineCapturedMidiEvent
 */

/**
 * @typedef {object} EngineErrorDetail
 * @property {string} title
 * @property {string} message
 * @property {string} code
 * @property {string} severity
 * @property {number} timestamp
 */

/**
 * @typedef {Omit<DawEngineState, "lastError"> & {
 *   lastError: string | DawEngineError | EngineErrorDetail | null,
 * }} EngineReactiveState
 */

/**
 * Decodes a base64 or data-URI audio payload into raw bytes.
 *
 * @param {string} input - Base64 or data URL string
 * @returns {Uint8Array} Decoded binary audio payload
 */
function decodeBase64AudioBytes(input) {
  const b64 = String(input || "")
    .replace(/^data:[^;]+;base64,/, "")
    .trim();
  if (!b64) {
    throw new Error("Empty base64 audio payload");
  }
  if (typeof atob === "function") {
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf;
  }
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

/**
 * Fallback pure-JS PCM WAV decoder when Web Audio `decodeAudioData` is unavailable or fails.
 *
 * @param {ArrayBuffer} arrayBuf - Raw WAV file bytes
 * @returns {CachedSampleBuffer | null} Decoded channel buffer or null if invalid WAV
 */
function decodeWavPcmFallback(arrayBuf) {
  if (!arrayBuf || arrayBuf.byteLength < 44) return null;
  const view = new DataView(arrayBuf);
  /** @param {number} off */
  const str4 = (off) =>
    String.fromCharCode(
      view.getUint8(off),
      view.getUint8(off + 1),
      view.getUint8(off + 2),
      view.getUint8(off + 3),
    );
  if (str4(0) !== "RIFF" || str4(8) !== "WAVE") return null;

  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 44100;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= arrayBuf.byteLength) {
    const chunkId = str4(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === "fmt " && offset + 24 <= arrayBuf.byteLength) {
      audioFormat = view.getUint16(offset + 8, true);
      numChannels = Math.max(1, view.getUint16(offset + 10, true));
      sampleRate = Math.max(8000, view.getUint32(offset + 12, true));
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, arrayBuf.byteLength - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (dataOffset < 0 || dataSize <= 0) return null;

  const bytesPerSample = Math.max(1, Math.floor(bitsPerSample / 8));
  const frameBytes = bytesPerSample * numChannels;
  const numFrames = Math.floor(dataSize / frameBytes);
  const channels = Array.from(
    { length: numChannels },
    () => new Float32Array(numFrames),
  );

  let pos = dataOffset;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let val = 0;
      if (bitsPerSample === 16) {
        val = view.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(pos);
        const b1 = view.getUint8(pos + 1);
        const b2 = view.getUint8(pos + 2);
        let raw = b0 | (b1 << 8) | (b2 << 16);
        if (raw & 0x800000) raw |= ~0xffffff;
        val = raw / 8388608;
      } else if (bitsPerSample === 32 && audioFormat === 3) {
        val = view.getFloat32(pos, true);
      } else if (bitsPerSample === 32) {
        val = view.getInt32(pos, true) / 2147483648;
      } else if (bitsPerSample === 8) {
        val = (view.getUint8(pos) - 128) / 128;
      }
      channels[ch][i] = Math.max(-1, Math.min(1, val));
      pos += bytesPerSample;
    }
  }

  return {
    numberOfChannels: numChannels,
    length: numFrames,
    sampleRate,
    duration: numFrames / sampleRate,
    getChannelData: (ch = 0) => channels[ch] || channels[0],
  };
}

/**
 * Core ShadowClaw DAW audio/MIDI engine managing Web Audio routing,
 * lookahead transport scheduling, live MIDI/audio recording, DSP editing,
 * and offline bouncing/interchange.
 */
export class DawEngine extends EventTarget {
  /**
   * Creates a new DawEngine instance.
   *
   * @param {DawEngineOptions} [options={}] - Engine initialization options
   */
  constructor(options = {}) {
    super();
    /** @type {DawEngineOptions} */
    this.options = options;
    /** @type {EngineHistory} */
    this.history = createHistory(50);

    if (typeof fetch === "function") {
      loadBundledSoundfontAsync("drums").catch(() => {});
      loadBundledSoundfontAsync("gm").catch(() => {});
    }

    /** @type {EngineProject} */
    const initialProject =
      this.options.project ||
      this._restoreSavedProject() ||
      createProject("basic-beat");
    /** @type {string | null} */
    const initialTrackId = initialProject.tracks[0]?.id || null;

    /** @type {Signal.State<EngineProject>} */
    this.project = new State(initialProject);
    /** @type {Signal.State<number>} */
    this.liveRevision = new State(0);
    /** @type {Signal.State<string | null>} */
    this.selectedTrackId = new State(initialTrackId);
    /** @type {Signal.State<EngineReactiveState>} */
    this.state = new State({
      audio: "locked",
      isLeader: false,
      playing: false,
      positionPpqn: 0,
      bar: 1,
      beat: 1,
      step: 0,
      bpm: initialProject.bpm,
      bpmRange: { min: MIN_BPM, max: MAX_BPM },
      trackCount: initialProject.tracks.length,
      selectedTrackId: initialTrackId,
      lastBounce: null,
      lastError: null,
    });

    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {SharedAudioHost | null} */
    this.audioHost = this.options.audioHost || null;
    /** @type {AudioEngineGraph | null} */
    this.graph = null;
    /** @type {Worker | null} */
    this._worker = null;
    /** @type {ReturnType<typeof setInterval> | null} */
    this._intervalId = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._persistTimer = null;
    /** @type {number} */
    this._lastSchedulePpqn = 0;
    /** @type {number} */
    this._lastScheduleAudioTime = 0;
    /** @type {number} */
    this._anchorPpqn = 0;
    /** @type {number} */
    this._anchorAudioTime = 0;
    /** @type {number | null} */
    this._scheduledUntilPpqn = null;
    /** @type {number | null} */
    this._scheduledUntilUnwrapped = null;
    /** @type {Set<EngineVoiceHandle | TrackAudioBufferSourceNode>} */
    this._activeVoices = new Set();
    /** @type {Map<string, EngineVoiceHandle>} */
    this._liveVoices = new Map();
    /** @type {Map<string, Set<number>>} */
    this._sustainedNotes = new Map();
    /** @type {Map<string, boolean>} */
    this._sustainPedal = new Map();
    /** @type {Map<string, number>} */
    this._pitchBendByTrack = new Map();
    /** @type {EngineCapturedMidiEvent[]} */
    this._captureBuffer = [];
    /** @type {EngineCapturedMidiEvent[]} */
    this._midiRecordingEvents = [];
    /** @type {"midi" | "audio" | null} */
    this._recordingKind = null;
    /** @type {string | null} */
    this._recordingTrackId = null;
    /** @type {number} */
    this._recordingStartBeat = 0;
    /** @type {EngineProject | null} */
    this._liveGestureBaseProject = null;
    /** @type {Signal.State<number>} */
    this.midiCaptureCount = new State(0);
    /** @type {Signal.State<number[]>} */
    this.activeLivePitches = new State([]);
    /** @type {Map<string, AudioBuffer | CachedSampleBuffer>} */
    this._sampleCache = new Map();
    /** @type {ReturnType<typeof captureNoiseProfile> | null} */
    this._noiseProfile = null;
    /** @type {AudioRecorder | null} */
    this._recorder = null;
    /** @type {boolean} */
    this._recording = false;

    this._initAudioContext();
    this._initSchedulerClock();
    this._updateGraph();
    /** @type {MidiIoManager} */
    this.midi = createMidiIo(this);
  }

  /**
   * Returns `window.localStorage` when running in a browser window, avoiding
   * Node.js's global `localStorage` getter when `--localstorage-file` is unset.
   *
   * @returns {Storage | null}
   */
  _getLocalStorage() {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage || null;
    } catch (_) {
      return null;
    }
  }

  /**
   * Restores a previously persisted project from localStorage if valid.
   *
   * @returns {EngineProject | null}
   */
  _restoreSavedProject() {
    try {
      const storage = this._getLocalStorage();
      if (storage) {
        const raw = storage.getItem("scdaw:project");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (validateProject(parsed).valid) {
            return parsed;
          }
        }
      }
    } catch (_) {}
    return null;
  }

  /**
   * Persists the project snapshot to localStorage.
   *
   * @param {EngineProject} p
   * @returns {void}
   */
  _persistProject(p) {
    try {
      const storage = this._getLocalStorage();
      if (storage) {
        storage.setItem("scdaw:project", JSON.stringify(p));
      }
    } catch (_) {}
  }

  /**
   * Debounces project persistence to localStorage.
   *
   * @param {EngineProject} p
   * @returns {void}
   */
  _schedulePersistProject(p) {
    if (this._persistTimer) clearTimeout(this._persistTimer);
    this._persistTimer = setTimeout(() => {
      this._persistTimer = null;
      this._persistProject(p);
    }, 500);
    if (
      typeof (/** @type {any} */ (this._persistTimer)?.unref) === "function"
    ) {
      /** @type {any} */ (this._persistTimer).unref();
    }
  }

  /**
   * Map of active Web Audio track routing nodes keyed by track ID.
   *
   * @returns {Map<string, TrackGraphNodes>}
   */
  get trackNodes() {
    return this.graph?.tracks || new Map();
  }

  /**
   * Returns an optional live input from a shared ShadowClaw audio bus.
   *
   * @param {string} [name="vm"] - Shared audio bus name
   * @returns {AudioNode | null} Routable bus output, or null without a shared host
   */
  getAudioInputNode(name = "vm") {
    return this.audioHost?.getBus(name).getOutputNode() || null;
  }

  /**
   * Ensures an AudioContext is initialized, resumed, and wired to the audio graph.
   *
   * @returns {Promise<AudioContext | null>} Active AudioContext or null if unsupported
   */
  async ensureContext() {
    if (!this.ctx) {
      this._initAudioContext();
    }
    if (
      this.ctx &&
      typeof this.ctx.resume === "function" &&
      this.ctx.state === "suspended"
    ) {
      if (this.audioHost) {
        await this.audioHost.resume({ create: true });
      } else {
        await this.ctx.resume();
      }
    }
    this._updateGraph();
    return this.ctx;
  }

  /**
   * Initializes the Web Audio context from options or browser globals.
   *
   * @returns {void}
   */
  _initAudioContext() {
    if (this.audioHost) {
      this.ctx = this.audioHost.getContext({ create: true });
      this.audioHost.subscribe(() => this._updateAudioState());
      this._updateAudioState();
      return;
    }
    if (this.options.audioContext) {
      this.ctx = this.options.audioContext;
      this._updateAudioState();
      return;
    }
    const win =
      typeof window !== "undefined"
        ? /** @type {WindowWithAudioVendors} */ (window)
        : null;
    const AudioCtx =
      this.options.AudioContextClass ||
      (win ? win.AudioContext || win.webkitAudioContext : null);

    if (AudioCtx) {
      try {
        this.ctx = new AudioCtx({ latencyHint: "interactive" });
        this._updateAudioState();
        this.ctx.addEventListener?.("statechange", () =>
          this._updateAudioState(),
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : String(err ?? "AudioContext error");
        this._updateState({ audio: "unsupported", lastError: msg });
      }
    } else {
      this._updateState({ audio: "unsupported" });
    }
  }

  /**
   * Syncs the reactive `state.audio` field with `this.ctx.state`.
   *
   * @returns {void}
   */
  _updateAudioState() {
    if (!this.ctx) {
      this._updateState({ audio: "unsupported" });
      return;
    }
    const s = this.ctx.state;
    const mapped =
      s === "running" ? "running" : s === "suspended" ? "locked" : s;
    this._updateState({ audio: mapped });
  }

  /**
   * Initializes a background Web Worker clock for lookahead scheduling when supported.
   *
   * @returns {void}
   */
  _initSchedulerClock() {
    if (
      typeof Worker !== "undefined" &&
      typeof Blob !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      try {
        const code = `
          let timer = null;
          self.onmessage = (e) => {
            if (e.data === "start") {
              if (!timer) timer = setInterval(() => self.postMessage("tick"), 25);
            } else if (e.data === "stop") {
              if (timer) { clearInterval(timer); timer = null; }
            }
          };
        `;
        const blob = new Blob([code], { type: "application/javascript" });
        this._worker = new Worker(URL.createObjectURL(blob));
        this._worker.onmessage = () => this._onClockTick();
        return;
      } catch (_) {}
    }
    // Fallback: standard setInterval
  }

  /**
   * Rebuilds and synchronizes the Web Audio track/master graph with the current project.
   *
   * @returns {void}
   */
  _updateGraph() {
    if (!this.ctx) return;
    const p = this.project.get();

    if (!this.graph) {
      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(
        p.master.volume ?? 0.8,
        this.ctx.currentTime,
      );

      const masterCompressor = this.ctx.createDynamicsCompressor();
      masterCompressor.threshold.setValueAtTime(-3, this.ctx.currentTime);
      masterCompressor.ratio.setValueAtTime(12, this.ctx.currentTime);

      const masterAnalyser = this.ctx.createAnalyser();
      masterAnalyser.fftSize = 1024;

      masterGain.connect(masterCompressor);
      masterCompressor.connect(masterAnalyser);
      const destination =
        this.audioHost?.getBus("daw").getInputNode() || this.ctx.destination;
      masterAnalyser.connect(destination);

      this.graph = {
        masterGain,
        master: masterGain,
        masterCompressor,
        masterAnalyser,
        tracks: new Map(),
      };
    } else {
      this.graph.masterGain.gain.setValueAtTime(
        p.master.volume ?? 0.8,
        this.ctx.currentTime,
      );
    }

    // Synchronize track nodes
    const activeIds = new Set(p.tracks.map((t) => t.id));
    for (const [id, nodes] of this.graph.tracks) {
      if (!activeIds.has(id)) {
        if (nodes.sends) {
          for (const sendObj of nodes.sends.values()) {
            sendObj.gainNode.disconnect();
          }
        }
        nodes.gain.disconnect();
        this.graph.tracks.delete(id);
      }
    }

    const hasSolo = p.tracks.some((t) => t.solo);
    for (const track of p.tracks) {
      let nodes = this.graph.tracks.get(track.id);
      if (!nodes) {
        const gain = this.ctx.createGain();
        const panner =
          typeof this.ctx.createStereoPanner === "function"
            ? this.ctx.createStereoPanner()
            : null;
        const analyser = this.ctx.createAnalyser();
        analyser.fftSize = 512;

        if (panner) {
          gain.connect(panner);
          panner.connect(analyser);
        } else {
          gain.connect(analyser);
        }
        analyser.connect(this.graph.masterGain);

        nodes = {
          gain,
          input: gain,
          fxChain: null,
          fxSig: "",
          panner,
          analyser,
          sends: new Map(),
        };
        this.graph.tracks.set(track.id, nodes);
      }

      // Rebuild per-track FX chain when track.fx changes
      const fxList =
        Array.isArray(track.fx) && track.fx.length > 0
          ? track.fx
          : Array.isArray(track.params?.defaultFx)
            ? track.params.defaultFx
            : [];
      const nextFxSig = JSON.stringify(fxList);
      if (nodes.fxSig !== nextFxSig) {
        if (nodes.fxChain && typeof nodes.fxChain.disconnect === "function") {
          nodes.fxChain.disconnect();
        }
        const chain = buildTrackFxChain(
          this.ctx,
          nodes.gain,
          fxList,
          p.bpm || 120,
        );
        nodes.fxChain = chain;
        nodes.input = chain.input || nodes.gain;
        nodes.fxSig = nextFxSig;
      }

      // Update volume & pan
      const effectiveVol =
        track.mute || (hasSolo && !track.solo) ? 0 : track.volume;
      nodes.gain.gain.setValueAtTime(effectiveVol, this.ctx.currentTime);
      if (nodes.panner && nodes.panner.pan) {
        nodes.panner.pan.setValueAtTime(track.pan || 0, this.ctx.currentTime);
      }
    }

    // Configure auxiliary sends & routing
    for (const track of p.tracks) {
      const nodes = this.graph.tracks.get(track.id);
      if (!nodes) continue;
      if (!nodes.sends) nodes.sends = new Map();

      /** @type {Set<string>} */
      const activeSendTargets = new Set();
      if (Array.isArray(track.sends)) {
        for (const send of track.sends) {
          activeSendTargets.add(send.targetTrackId);
          const targetNodes = this.graph.tracks.get(send.targetTrackId);
          if (!targetNodes) continue;

          let sendObj = nodes.sends.get(send.targetTrackId);
          if (!sendObj) {
            const gainNode = this.ctx.createGain();
            nodes.gain.connect(gainNode);
            gainNode.connect(targetNodes.gain);
            sendObj = { gainNode };
            nodes.sends.set(send.targetTrackId, sendObj);
          }
          const effectiveLevel =
            track.mute || (hasSolo && !track.solo) ? 0 : (send.level ?? 0);
          sendObj.gainNode.gain.setValueAtTime(
            effectiveLevel,
            this.ctx.currentTime,
          );
        }
      }

      for (const [targetId, sendObj] of nodes.sends) {
        if (!activeSendTargets.has(targetId)) {
          sendObj.gainNode.disconnect();
          nodes.sends.delete(targetId);
        }
      }
    }
  }

  /**
   * Merges a partial patch into the reactive engine state signal.
   *
   * @param {Partial<EngineReactiveState>} patch
   * @returns {void}
   */
  _updateState(patch) {
    const current = this.state.get();
    this.state.set({ ...current, ...patch });
  }

  /**
   * Formats and records a user-facing error on engine state and dispatches `scdaw-error`.
   *
   * @param {unknown} err - Error value or DOMException
   * @param {{ title?: string, context?: string, severity?: string }} [options={}] - Error reporting options
   * @returns {EngineErrorDetail} Structured error detail payload
   */
  reportError(err, { title = "Error", context = "", severity = "error" } = {}) {
    const errObj = /** @type {{ name?: unknown } | null | undefined} */ (err);
    /** @type {EngineErrorDetail} */
    const detail = {
      title: String(title || "Error"),
      message: formatUserError(err, context),
      code: String(errObj?.name || "Error"),
      severity,
      timestamp: Date.now(),
    };
    this._updateState({ lastError: detail });
    if (typeof CustomEvent !== "undefined") {
      this.dispatchEvent(new CustomEvent("scdaw-error", { detail }));
    }
    return detail;
  }

  /**
   * Clears the current `lastError` state.
   *
   * @returns {void}
   */
  clearError() {
    this._updateState({ lastError: null });
  }

  /**
   * Returns a deep-cloned snapshot of the current engine state.
   *
   * @returns {EngineReactiveState}
   */
  getState() {
    return structuredClone(this.state.get());
  }

  /**
   * Returns a deep-cloned snapshot of the current project.
   *
   * @returns {EngineProject}
   */
  getProject() {
    return structuredClone(this.project.get());
  }

  /**
   * Selects a track by ID if it exists in the current project.
   *
   * @param {string | null | undefined} trackId - Target track ID
   * @returns {string | null} Resulting selected track ID
   */
  selectTrack(trackId) {
    if (!trackId) return this.selectedTrackId.get();
    const p = this.project.get();
    const exists = p.tracks.some((t) => t.id === trackId);
    if (!exists) return this.selectedTrackId.get();
    this.selectedTrackId.set(trackId);
    this._updateState({ selectedTrackId: trackId });
    return trackId;
  }

  /**
   * Ensures `selectedTrackId` points to an existing track or null.
   *
   * @param {EngineProject} p
   * @returns {void}
   */
  _ensureValidSelectedTrack(p) {
    if (!p || !Array.isArray(p.tracks)) return;
    const current = this.selectedTrackId.get();
    if (!current || !p.tracks.some((t) => t.id === current)) {
      const nextId = p.tracks[0]?.id || null;
      this.selectedTrackId.set(nextId);
      this._updateState({ selectedTrackId: nextId });
    }
  }

  /**
   * Attempts to resume the AudioContext and returns the resulting audio status.
   *
   * @returns {Promise<string>} Audio state ("running", "locked", or "unsupported")
   */
  async unlockAudio() {
    if (this.audioHost) {
      await this.audioHost.resume({ create: true });
      this._updateAudioState();
      return this.state.get().audio;
    }
    if (this.ctx && typeof this.ctx.resume === "function") {
      await this.ctx.resume();
      this._updateAudioState();
      return this.state.get().audio;
    }
    return "unsupported";
  }

  /**
   * Auditions a single metronome click immediately.
   *
   * @param {boolean} [isAccent=true] - Whether to play the downbeat accent pitch
   * @returns {Promise<void>}
   */
  async previewMetronomeClick(isAccent = true) {
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      try {
        await this.unlockAudio();
      } catch (_) {}
    }
    if (!this.graph) {
      this._updateGraph();
    }
    const when = this.ctx.currentTime || 0;
    this._scheduleMetronomeClick(when, isAccent);
  }

  /**
   * Starts or resumes transport playback from the current playhead position.
   *
   * @returns {Promise<void>}
   */
  async play() {
    if (this.ctx && this.ctx.state === "suspended") {
      try {
        await this.unlockAudio();
      } catch (_) {}
    }
    this._updateAudioState();
    if (this.ctx && !this.graph) {
      this._updateGraph();
    }

    const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;
    const startPpqn = this.state.get().positionPpqn || 0;
    this._lastScheduleAudioTime = nowAudio;
    this._lastSchedulePpqn = startPpqn;
    this._anchorAudioTime = nowAudio;
    this._anchorPpqn = startPpqn;
    this._scheduledUntilPpqn = null;
    this._scheduledUntilUnwrapped = null;
    this._updateState({ playing: true });

    // Schedule the first lookahead window synchronously so beat-0 audio clips start immediately
    this._onClockTick();

    if (this._worker) {
      this._worker.postMessage("start");
    } else if (!this._intervalId) {
      this._intervalId = setInterval(() => this._onClockTick(), 25);
    }
  }

  /**
   * Pauses transport playback and silences active scheduled voices.
   *
   * @returns {Promise<void>}
   */
  async pause() {
    this._updateState({ playing: false });

    for (const voice of this._activeVoices) {
      try {
        if (typeof voice.stop === "function") voice.stop(0);
        if (typeof voice.disconnect === "function") voice.disconnect();
      } catch (_) {}
    }
    this._activeVoices.clear();
    this._scheduledUntilPpqn = null;
    this._scheduledUntilUnwrapped = null;

    if (this._worker) {
      this._worker.postMessage("stop");
    }
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  /**
   * Seeks the transport playhead to the given PPQN pulse position.
   *
   * @param {number} ppqn - Target pulse position
   * @returns {{ ok: boolean, positionPpqn: number, bar: number, beat: number, step: number }} Seek result
   */
  seek(ppqn) {
    const p = this.project.get();
    const totalPulses = computeProjectTotalPulses(p);
    const targetPpqn = Math.max(
      0,
      Math.min(totalPulses - 1, Math.round(Number(ppqn) || 0)),
    );
    const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;

    this._lastScheduleAudioTime = nowAudio;
    this._lastSchedulePpqn = targetPpqn;
    this._anchorAudioTime = nowAudio;
    this._anchorPpqn = targetPpqn;
    this._scheduledUntilPpqn = null;
    this._scheduledUntilUnwrapped = null;

    const wasPlaying = this.state.get().playing;
    if (wasPlaying) {
      for (const voice of this._activeVoices) {
        try {
          if (typeof voice.stop === "function") voice.stop(0);
          if (typeof voice.disconnect === "function") voice.disconnect();
        } catch (_) {}
      }
      this._activeVoices.clear();
    }

    const { bar, beat } = pulseToBarBeat(targetPpqn, p);
    const step = Math.floor(targetPpqn / PPQN.SemiQuaver);
    this._updateState({
      positionPpqn: targetPpqn,
      bar,
      beat,
      step,
    });

    if (wasPlaying) {
      this._onClockTick();
    }

    return { ok: true, positionPpqn: targetPpqn, bar, beat, step };
  }

  /**
   * Stops transport playback, resets playhead to 0, and silences active voices.
   *
   * @returns {Promise<void>}
   */
  async stop() {
    this._updateState({
      playing: false,
      positionPpqn: 0,
      bar: 1,
      beat: 1,
      step: 0,
    });
    this._lastSchedulePpqn = 0;
    this._anchorPpqn = 0;
    this._anchorAudioTime = 0;
    this._scheduledUntilPpqn = null;
    this._scheduledUntilUnwrapped = null;

    for (const voice of this._activeVoices) {
      try {
        if (typeof voice.stop === "function") voice.stop(0);
        if (typeof voice.disconnect === "function") voice.disconnect();
      } catch (_) {}
    }
    this._activeVoices.clear();

    if (this._worker) {
      this._worker.postMessage("stop");
    }
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  /**
   * Immediately stops transport and releases all active, live, and sustained voices.
   *
   * @returns {void}
   */
  panic() {
    this.stop();
    for (const voice of this._activeVoices) {
      try {
        if (typeof voice.stop === "function") voice.stop(0);
        if (typeof voice.disconnect === "function") voice.disconnect();
      } catch (_) {}
    }
    this._activeVoices.clear();
    this._liveVoices.clear();
    this._sustainedNotes.clear();
    this._sustainPedal.clear();
    this._pitchBendByTrack.clear();
    this._syncActiveLivePitches();
    this._scheduledUntilPpqn = null;
    this._scheduledUntilUnwrapped = null;
  }

  /**
   * Synchronizes `activeLivePitches` signal with held live voices.
   *
   * @returns {void}
   */
  _syncActiveLivePitches() {
    /** @type {Set<number>} */
    const pitches = new Set();
    for (const key of this._liveVoices.keys()) {
      const sep = key.lastIndexOf(":");
      const pitch = Number(key.slice(sep + 1));
      if (Number.isFinite(pitch)) pitches.add(pitch);
    }
    this.activeLivePitches.set([...pitches]);
  }

  /**
   * Appends a live MIDI capture event to the rolling capture and recording buffers.
   *
   * @param {EngineCapturedMidiEvent} evt
   * @returns {void}
   */
  _recordCaptureEvent(evt) {
    this._captureBuffer.push(evt);
    if (this._captureBuffer.length > 500) {
      this._captureBuffer.splice(0, this._captureBuffer.length - 500);
    }
    this.midiCaptureCount.set(
      this._captureBuffer.filter((e) => e.type === "on").length,
    );
    if (this._recording && this._recordingKind === "midi") {
      this._midiRecordingEvents.push(evt);
    }
  }

  /**
   * Computes the exact current playhead position in PPQN, optionally compensating for output latency.
   *
   * @param {{ compensateOutputLatency?: boolean }} [options={}] - Playhead calculation options
   * @returns {number} Current playhead position in PPQN
   */
  getExactPlayheadPpqn({ compensateOutputLatency = false } = {}) {
    const s = this.state.get();
    if (!s.playing) {
      return Math.max(0, Math.round(s.positionPpqn || 0));
    }
    const p = this.project.get();
    const bpm = p.bpm || 120;
    const totalPulses = computeProjectTotalPulses(p);
    const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;
    const latencySec = compensateOutputLatency
      ? Number(this.ctx?.outputLatency || 0) +
        Number(this.ctx?.baseLatency || 0)
      : 0;
    const elapsedSec = Math.max(
      0,
      nowAudio - this._anchorAudioTime - latencySec,
    );
    const unwrapped = this._anchorPpqn + secondsToPulses(elapsedSec, bpm);
    return Math.max(0, Math.round(unwrapped % totalPulses));
  }

  /**
   * Auditions a short non-gated note on a track (e.g. when adding a note in the
   * Piano Roll or Step Sequencer) without polluting MIDI capture.
   *
   * @param {string | null | undefined} trackId - Target track ID (defaults to selected track)
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {number} [velocity=0.85] - Normalized velocity (0..1)
   * @param {number} [durationPpqn=240] - Note duration in PPQN ticks
   * @returns {EngineVoiceHandle | null} Triggered voice handle or null
   */
  previewNote(trackId, pitch, velocity = 0.85, durationPpqn = 240) {
    const p = this.project.get();
    const targetId = trackId || this.selectedTrackId.get();
    const track = p.tracks.find((t) => t.id === targetId);
    if (!track) return null;

    if (
      this.ctx?.state === "suspended" &&
      typeof this.ctx.resume === "function"
    ) {
      this.ctx.resume().catch(() => {});
    }

    if (!this.ctx) return null;
    const dest =
      this.graph?.tracks?.get(track.id)?.input || this.ctx.destination;
    if (!dest) return null;

    const instrument =
      track.instrument ||
      (track.kind === "drums" ? "drums" : track.params?.instrument || "synth");
    /** @type {EngineVoiceHandle | null} */
    const voice = triggerInstrumentVoice(
      this.ctx,
      dest,
      /** @type {Parameters<typeof triggerInstrumentVoice>[2]} */ (
        /** @type {unknown} */ ({
          instrument,
          trackInstrument: track.instrument,
          trackKind: track.kind,
          note: { pitch, velocity, duration: durationPpqn },
          params: track.params || {},
          trackVolume: track.volume ?? 0.8,
          trackPan: track.pan ?? 0,
          gate: false,
        })
      ),
      this.ctx.currentTime,
      p.bpm || 120,
    );
    if (voice) {
      voice.trackId = track.id;
      this._activeVoices.add(voice);
      voice.onended = () => {
        this._activeVoices.delete(voice);
      };
    }
    return voice || null;
  }

  /**
   * Triggers a gated live MIDI note-on on a track and records capture state.
   *
   * @param {string | null | undefined} trackId - Target track ID (defaults to selected track)
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {number} [velocity=0.8] - Normalized velocity (0..1)
   * @param {{ nowAudio?: number | null, fromMidi?: boolean }} [options={}] - Live note options
   * @returns {EngineVoiceHandle | null} Last triggered voice handle or null
   */
  liveNoteOn(
    trackId,
    pitch,
    velocity = 0.8,
    { nowAudio = null, fromMidi = true } = {},
  ) {
    const p = this.project.get();
    const targetId = trackId || this.selectedTrackId.get();
    const track = p.tracks.find((t) => t.id === targetId);
    if (!track) return null;

    if (
      this.ctx?.state === "suspended" &&
      typeof this.ctx.resume === "function"
    ) {
      this.ctx.resume().catch(() => {});
    }

    const transformed = transformLiveMidiNote(track, { pitch, velocity });
    if (!transformed) return null;

    const notes = Array.isArray(transformed) ? transformed : [transformed];
    const now = nowAudio ?? (this.ctx ? this.ctx.currentTime : 0);
    const bpm = p.bpm || 120;
    const ppqn = this.getExactPlayheadPpqn({ compensateOutputLatency: true });
    const timestampMs = Date.now();
    const dest =
      this.graph?.tracks?.get(track.id)?.input || this.ctx?.destination;

    /** @type {EngineVoiceHandle | null} */
    let lastHandle = null;
    for (const n of notes) {
      const key = `${track.id}:${n.pitch}`;
      const existing = this._liveVoices.get(key);
      if (existing) {
        try {
          if (typeof existing.release === "function") existing.release(now);
          else if (typeof existing.stop === "function") existing.stop(now);
        } catch (_) {}
        this._liveVoices.delete(key);
        this._activeVoices.delete(existing);
      }

      this._recordCaptureEvent({
        type: "on",
        trackId: track.id,
        pitch: n.pitch,
        velocity: n.velocity,
        ppqn,
        timeMs: timestampMs,
      });

      if (this.ctx && dest) {
        const instrument =
          track.instrument ||
          (track.kind === "drums"
            ? "drums"
            : track.params?.instrument || "synth");
        /** @type {EngineVoiceHandle | null} */
        const voice = triggerInstrumentVoice(
          this.ctx,
          dest,
          /** @type {Parameters<typeof triggerInstrumentVoice>[2]} */ (
            /** @type {unknown} */ ({
              instrument,
              trackInstrument: track.instrument,
              trackKind: track.kind,
              note: { pitch: n.pitch, velocity: n.velocity, duration: 480 },
              params: track.params || {},
              trackVolume: track.volume ?? 0.8,
              trackPan: track.pan ?? 0,
              gate: true,
            })
          ),
          now,
          bpm,
        );
        if (voice) {
          voice.trackId = track.id;
          const bend = this._pitchBendByTrack.get(track.id);
          if (bend && typeof voice.setPitchBend === "function") {
            voice.setPitchBend(bend, now);
          }
          this._activeVoices.add(voice);
          this._liveVoices.set(key, voice);
          voice.onended = () => {
            this._activeVoices.delete(voice);
            if (this._liveVoices.get(key) === voice) {
              this._liveVoices.delete(key);
              this._syncActiveLivePitches();
            }
          };
          lastHandle = voice;
        }
      }

      if (fromMidi && this.midi?.sendNoteOn && track.midiOutput?.enabled) {
        this.midi.sendNoteOn(track.id, n.pitch, n.velocity);
      }
    }

    this._syncActiveLivePitches();
    return lastHandle;
  }

  /**
   * Releases a gated live MIDI note-off on a track (respecting sustain pedal).
   *
   * @param {string | null | undefined} trackId - Target track ID (defaults to selected track)
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {{ nowAudio?: number | null, fromMidi?: boolean }} [options={}] - Live note-off options
   * @returns {void}
   */
  liveNoteOff(trackId, pitch, { nowAudio = null, fromMidi = true } = {}) {
    const p = this.project.get();
    const targetId = trackId || this.selectedTrackId.get();
    const track = p.tracks.find((t) => t.id === targetId);
    if (!track) return;

    const now = nowAudio ?? (this.ctx ? this.ctx.currentTime : 0);
    const ppqn = this.getExactPlayheadPpqn({ compensateOutputLatency: true });
    const timestampMs = Date.now();

    this._recordCaptureEvent({
      type: "off",
      trackId: track.id,
      pitch,
      velocity: 0,
      ppqn,
      timeMs: timestampMs,
    });

    if (this._sustainPedal.get(track.id)) {
      let set = this._sustainedNotes.get(track.id);
      if (!set) {
        set = new Set();
        this._sustainedNotes.set(track.id, set);
      }
      set.add(pitch);
      return;
    }

    const key = `${track.id}:${pitch}`;
    const voice = this._liveVoices.get(key);
    if (voice) {
      this._liveVoices.delete(key);
      this._syncActiveLivePitches();
      try {
        if (typeof voice.release === "function") {
          voice.release(now);
        } else if (typeof voice.stop === "function") {
          voice.stop(now);
        }
      } catch (_) {}
    }

    if (fromMidi && this.midi?.sendNoteOff && track.midiOutput?.enabled) {
      this.midi.sendNoteOff(track.id, pitch);
    }
  }

  /**
   * Sets sustain pedal state for a track and releases sustained notes on pedal-up.
   *
   * @param {string | null | undefined} trackId - Target track ID (defaults to selected track)
   * @param {boolean} down - True if sustain pedal is depressed
   * @returns {void}
   */
  setSustainPedal(trackId, down) {
    const targetId = trackId || this.selectedTrackId.get();
    if (!targetId) return;
    const isDown = Boolean(down);
    this._sustainPedal.set(targetId, isDown);
    if (!isDown) {
      const held = this._sustainedNotes.get(targetId);
      if (held && held.size > 0) {
        const pitches = [...held];
        held.clear();
        for (const p of pitches) {
          this.liveNoteOff(targetId, p);
        }
      }
    }
  }

  /**
   * Sets normalized pitch bend (-1..1) on a track and updates active live voices.
   *
   * @param {string | null | undefined} trackId - Target track ID (defaults to selected track)
   * @param {number} normalized - Normalized pitch bend in [-1, 1]
   * @param {number} [rangeSemitones=2] - Pitch bend range in semitones
   * @returns {void}
   */
  setPitchBend(trackId, normalized, rangeSemitones = 2) {
    const targetId = trackId || this.selectedTrackId.get();
    if (!targetId) return;
    const clamped = Math.max(-1, Math.min(1, Number(normalized) || 0));
    const semitones = clamped * rangeSemitones;
    this._pitchBendByTrack.set(targetId, semitones);
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const [key, voice] of this._liveVoices.entries()) {
      if (
        key.startsWith(`${targetId}:`) &&
        typeof voice.setPitchBend === "function"
      ) {
        voice.setPitchBend(semitones, now);
      }
    }
  }

  /**
   * Commits buffered live-captured MIDI notes to a track in the project.
   *
   * @param {string | null} [trackId=null] - Target track ID (defaults to selected track)
   * @returns {Promise<Record<string, any>>} Command result including added count and notes
   */
  async commitCapturedMidi(trackId = null) {
    const targetId = trackId || this.selectedTrackId.get();
    if (!targetId) return { addedCount: 0, notes: [] };
    const p = this.project.get();
    const events = this._captureBuffer.filter((e) => e.trackId === targetId);
    const notes = resolveCapturedMidiNotes(events, {
      bpm: p.bpm || 120,
      mode: this.state.get().playing ? "playing" : "stopped",
      commitPpqn: this.getExactPlayheadPpqn({ compensateOutputLatency: true }),
    });
    if (notes.length === 0) return { addedCount: 0, notes: [] };
    const res = await this.sendCommand("commit_captured_midi", {
      trackId: targetId,
      notes,
    });
    this._captureBuffer = this._captureBuffer.filter(
      (e) => e.trackId !== targetId,
    );
    this.midiCaptureCount.set(
      this._captureBuffer.filter((e) => e.type === "on").length,
    );
    return res;
  }

  /**
   * Re-anchors playback clock timing when BPM changes during active playback.
   *
   * @param {number} nowAudio - Current AudioContext time in seconds
   * @param {number} oldBpm - Previous BPM before change
   * @returns {void}
   */
  _reanchorPlaybackClock(nowAudio, oldBpm) {
    if (!this.state.get().playing) return;
    const elapsedSec = Math.max(0, nowAudio - this._anchorAudioTime);
    const unwrappedNow = this._anchorPpqn + secondsToPulses(elapsedSec, oldBpm);
    this._anchorPpqn = unwrappedNow;
    this._anchorAudioTime = nowAudio;
  }

  /**
   * Resolves the scheduled Web Audio timestamp for an event pulse, accounting for loop wraparound.
   *
   * @param {number} evPos - Event pulse position
   * @param {number} nextPos - Current wrapped playhead pulse
   * @param {number} totalPulses - Total loop length in pulses
   * @param {number} nowAudio - Current AudioContext time in seconds
   * @param {number} bpm - Current project BPM
   * @param {number} maxLateSec - Maximum catchup tolerance in seconds
   * @returns {number | null} AudioContext timestamp in seconds or null if too late
   */
  _resolveEventAudioTime(
    evPos,
    nextPos,
    totalPulses,
    nowAudio,
    bpm,
    maxLateSec,
  ) {
    let offsetPulses = evPos - nextPos;
    if (offsetPulses < -totalPulses / 2) offsetPulses += totalPulses;
    if (offsetPulses > totalPulses / 2) offsetPulses -= totalPulses;
    const rawEvTime = nowAudio + pulsesToSeconds(offsetPulses, bpm);
    if (rawEvTime < nowAudio - maxLateSec) return null;
    return Math.max(nowAudio, rawEvTime);
  }

  /**
   * Lookahead scheduler tick: schedules notes, audio clips, metronome clicks, and automation.
   *
   * @returns {void}
   */
  _onClockTick() {
    const s = this.state.get();
    if (!s.playing) return;

    const p = this.project.get();
    const bpm = p.bpm || 120;
    const totalPulses = computeProjectTotalPulses(p);

    const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;
    const elapsedSec = Math.max(0, nowAudio - this._anchorAudioTime);
    const unwrappedNow = this._anchorPpqn + secondsToPulses(elapsedSec, bpm);
    const nextPos = unwrappedNow % totalPulses;

    this._lastScheduleAudioTime = nowAudio;

    const LOOKAHEAD_SEC = 0.2;
    const MAX_LATE_CATCHUP_SEC = 0.05;
    const lookaheadPulses = secondsToPulses(LOOKAHEAD_SEC, bpm);
    const maxCatchupPulses = secondsToPulses(MAX_LATE_CATCHUP_SEC, bpm);
    const unwrappedLookaheadEnd = unwrappedNow + lookaheadPulses;

    const scheduledUntil = this._scheduledUntilUnwrapped;
    const isInitialSchedule =
      scheduledUntil === null || scheduledUntil === undefined;
    /** @type {number} */
    let schedFromUnwrapped;
    if (isInitialSchedule) {
      schedFromUnwrapped = Math.max(
        this._anchorPpqn,
        unwrappedNow - maxCatchupPulses,
      );
    } else {
      schedFromUnwrapped = Math.max(
        scheduledUntil,
        unwrappedNow - maxCatchupPulses,
      );
    }

    if (unwrappedLookaheadEnd > schedFromUnwrapped + 1e-6) {
      const schedStart = schedFromUnwrapped % totalPulses;
      const schedEnd = unwrappedLookaheadEnd % totalPulses;
      this._scheduledUntilPpqn = schedEnd;
      this._scheduledUntilUnwrapped = unwrappedLookaheadEnd;

      const events = computeEventsInRange(p, schedStart, schedEnd);

      if (this.ctx && this.graph) {
        const hasSolo = p.tracks.some((t) => t.solo);

        for (const ev of events) {
          const nodes = this.graph.tracks.get(ev.trackId);
          if (nodes) {
            const track = p.tracks.find((t) => t.id === ev.trackId);
            if (track && (track.automation?.cutoff?.length ?? 0) > 0) {
              const autoCutoff = automationValueAt(
                track,
                "cutoff",
                ev.position,
                ev.trackParams?.cutoff ?? 1200,
              );
              ev.trackParams = {
                ...(ev.trackParams || {}),
                cutoff: autoCutoff,
              };
            }

            const evTime = this._resolveEventAudioTime(
              ev.position,
              nextPos,
              totalPulses,
              nowAudio,
              bpm,
              MAX_LATE_CATCHUP_SEC,
            );
            if (evTime === null) continue;

            /** @type {EngineVoiceHandle | null} */
            const voice = triggerInstrumentVoice(
              this.ctx,
              nodes.input || nodes.gain,
              { ...ev, trackVolume: 1, trackPan: 0 },
              evTime,
              bpm,
            );
            if (voice) {
              voice.trackId = ev.trackId;
              this._activeVoices.add(voice);
              const origEnded = voice.onended;
              voice.onended = () => {
                this._activeVoices.delete(voice);
                if (typeof origEnded === "function") origEnded();
              };
            }
          }
        }

        // Schedule audio clips for audio tracks without duplication
        for (const track of p.tracks) {
          if (track.kind === "audio" && Array.isArray(track.audioClips)) {
            const nodes = this.graph.tracks.get(track.id);
            if (!nodes || track.mute || (hasSolo && !track.solo)) continue;
            for (const clip of track.audioClips) {
              if (clip.muted) continue;
              const clipStartPulses = Math.round(
                (clip.time || 0) * PPQN.Quarter,
              );
              const clipDurPulses = Math.round(
                (clip.duration || 4) * PPQN.Quarter,
              );
              const clipEndPulses = clipStartPulses + clipDurPulses;
              const clipPos = clipStartPulses % totalPulses;
              let clipInRange = false;
              if (schedStart <= schedEnd) {
                clipInRange = clipPos >= schedStart && clipPos < schedEnd;
              } else {
                clipInRange = clipPos >= schedStart || clipPos < schedEnd;
              }
              const midClipActive =
                !clipInRange &&
                isInitialSchedule &&
                clipStartPulses < schedStart &&
                schedStart < clipEndPulses;

              if (clipInRange || midClipActive) {
                const durSec = pulsesToSeconds(clipDurPulses, bpm);
                const { playbackRate, detuneCents } = computeClipPlaybackParams(
                  clip,
                  bpm,
                );
                /** @type {number | null} */
                let evTime;
                let sourceOffset = clip.offset || 0;
                let playDurSec = durSec;
                let sliceStartSec = 0;

                if (clipInRange) {
                  evTime = this._resolveEventAudioTime(
                    clipPos,
                    nextPos,
                    totalPulses,
                    nowAudio,
                    bpm,
                    MAX_LATE_CATCHUP_SEC,
                  );
                  if (evTime === null) continue;
                } else {
                  evTime = nowAudio;
                  sliceStartSec = pulsesToSeconds(
                    schedStart - clipStartPulses,
                    bpm,
                  );
                  playDurSec = Math.max(0, durSec - sliceStartSec);
                  if (playDurSec <= 0.001) continue;
                  sourceOffset =
                    (clip.offset || 0) + sliceStartSec * playbackRate;
                }

                /** @type {TrackAudioBufferSourceNode} */
                const source = this.ctx.createBufferSource();
                const cachedBuf = this._ensurePlayableAudioBuffer(
                  this.ctx,
                  this._sampleCache.get(/** @type {string} */ (clip.sample)),
                  clip.sample ?? null,
                );
                const sampleBuf =
                  cachedBuf ||
                  (this.ctx.createBuffer
                    ? this.ctx.createBuffer(
                        2,
                        Math.max(1, Math.round(this.ctx.sampleRate * 0.1)),
                        this.ctx.sampleRate,
                      )
                    : null);
                if (sampleBuf) {
                  source.buffer = /** @type {AudioBuffer} */ (sampleBuf);
                }
                if (playbackRate !== 1 && source.playbackRate?.setValueAtTime) {
                  source.playbackRate.setValueAtTime(playbackRate, evTime);
                }
                if (detuneCents !== 0 && source.detune?.setValueAtTime) {
                  source.detune.setValueAtTime(detuneCents, evTime);
                }
                const clipGain = this.ctx.createGain();
                scheduleClipGainAutomation(
                  clipGain.gain,
                  clip,
                  evTime,
                  playDurSec,
                  64,
                  sliceStartSec,
                  durSec,
                );
                source.connect(clipGain);
                clipGain.connect(nodes.input || nodes.gain);
                source.start(evTime, sourceOffset, playDurSec);
                source.trackId = track.id;
                this._activeVoices.add(source);
                const cleanupClip = () => {
                  this._activeVoices.delete(source);
                  try {
                    clipGain.disconnect();
                  } catch (_) {}
                };
                source.onended = cleanupClip;
              }
            }
          }
        }

        // Schedule Metronome Clicks if enabled
        if (p.metronome && p.metronome.enabled) {
          const bars = getBarTimeline(p);
          for (const barInfo of bars) {
            const count = Math.max(1, barInfo.beatsPerBar || 4);
            const beatStep = barInfo.lengthPulses / count;
            for (let b = 0; b < count; b++) {
              const beatPulse = Math.round(barInfo.startPulse + b * beatStep);
              let inRange = false;
              if (schedStart <= schedEnd) {
                inRange = beatPulse >= schedStart && beatPulse < schedEnd;
              } else {
                inRange = beatPulse >= schedStart || beatPulse < schedEnd;
              }
              if (inRange) {
                const beatTime = this._resolveEventAudioTime(
                  beatPulse,
                  nextPos,
                  totalPulses,
                  nowAudio,
                  bpm,
                  MAX_LATE_CATCHUP_SEC,
                );
                if (beatTime === null) continue;
                const isAccent = b === 0;
                this._scheduleMetronomeClick(beatTime, isAccent);
              }
            }
          }
        }
      }
    }

    if (this.ctx && this.graph) {
      const hasSolo = p.tracks.some((t) => t.solo);
      // Continuous parameter automation ramping (volume & pan)
      for (const track of p.tracks) {
        const nodes = this.graph.tracks.get(track.id);
        if (!nodes || !track.automation) continue;
        if (
          Array.isArray(track.automation.volume) &&
          track.automation.volume.length > 0
        ) {
          const targetVol =
            track.mute || (hasSolo && !track.solo)
              ? 0
              : automationValueAt(
                  track,
                  "volume",
                  nextPos,
                  track.volume ?? 0.8,
                );
          nodes.gain.gain.linearRampToValueAtTime(targetVol, nowAudio + 0.05);
        }
        if (
          Array.isArray(track.automation.pan) &&
          track.automation.pan.length > 0 &&
          nodes.panner?.pan
        ) {
          const targetPan = automationValueAt(
            track,
            "pan",
            nextPos,
            track.pan ?? 0,
          );
          nodes.panner.pan.linearRampToValueAtTime(targetPan, nowAudio + 0.05);
        }
      }
    }

    this._lastSchedulePpqn = nextPos;

    const { bar, beat } = pulseToBarBeat(nextPos, p);
    const step = Math.floor(nextPos / PPQN.SemiQuaver);

    this._updateState({
      positionPpqn: nextPos,
      bar,
      beat,
      step,
    });
  }

  /**
   * Schedules a single synthesized metronome click oscillator at `when`.
   *
   * @param {number} when - AudioContext timestamp in seconds
   * @param {boolean} isAccent - True for downbeat accent click
   * @returns {void}
   */
  _scheduleMetronomeClick(when, isAccent) {
    if (!this.ctx || !this.graph) return;
    const masterNode = this.graph.masterGain || this.graph.master;
    if (!masterNode) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const p = this.project.get();
      const metroVol = (p.metronome?.volume ?? 0.8) * 0.4;
      const actualWhen = Math.max(this.ctx.currentTime || 0, when);
      const duration = 0.05;

      osc.type = "sine";
      const startFreq = isAccent ? 1200 : 800;
      const endFreq = isAccent ? 400 : 300;
      osc.frequency.setValueAtTime(startFreq, actualWhen);
      if (typeof osc.frequency.exponentialRampToValueAtTime === "function") {
        osc.frequency.exponentialRampToValueAtTime(
          endFreq,
          actualWhen + duration,
        );
      }

      const peakGain = isAccent ? metroVol * 1.2 : metroVol;
      gain.gain.setValueAtTime(0.0001, actualWhen);
      if (typeof gain.gain.linearRampToValueAtTime === "function") {
        gain.gain.linearRampToValueAtTime(peakGain, actualWhen + 0.002);
      } else {
        gain.gain.setValueAtTime(peakGain, actualWhen);
      }
      if (typeof gain.gain.exponentialRampToValueAtTime === "function") {
        gain.gain.exponentialRampToValueAtTime(0.0001, actualWhen + duration);
      } else {
        gain.gain.setValueAtTime(0.0001, actualWhen + duration);
      }

      osc.connect(gain);
      gain.connect(masterNode);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_) {}
      };
      osc.start(actualWhen);
      osc.stop(actualWhen + duration);
    } catch (_) {}
  }

  /**
   * Reads real-time peak/RMS levels from the master and per-track analysers.
   *
   * @returns {{
   *   master: { peakDb: number, rmsDb: number, clipping: boolean },
   *   tracks: Record<string, { peakDb: number, rmsDb: number, clipping: boolean }>,
   * }} Master and per-track meter levels
   */
  getLevels() {
    if (!this.graph) {
      return {
        master: { peakDb: -100, rmsDb: -100, clipping: false },
        tracks: {},
      };
    }

    const buf = new Float32Array(512);
    this.graph.masterAnalyser.getFloatTimeDomainData(buf);
    const master = peakAndRms(buf);

    /** @type {Record<string, { peakDb: number, rmsDb: number, clipping: boolean }>} */
    const tracks = {};
    for (const [id, nodes] of this.graph.tracks) {
      const tBuf = new Float32Array(256);
      nodes.analyser.getFloatTimeDomainData(tBuf);
      tracks[id] = peakAndRms(tBuf);
    }

    return { master, tracks };
  }

  /**
   * Renders the current project offline to WAV or transcoded audio format.
   *
   * @param {{
   *   loops?: number,
   *   bitDepth?: 16 | 24 | 32,
   *   sampleRate?: number,
   *   tailSeconds?: number,
   *   trimSilence?: boolean,
   *   saveToWorkspace?: boolean,
   *   saveToOpfs?: boolean,
   *   conversationId?: string,
   *   filename?: string | null,
   *   format?: AudioExportFormat | string,
   *   bitrateKbps?: number,
   *   onProgress?: ((progress: number) => void) | null,
   *   ffmpegLoader?: (() => Promise<any>) | null,
   * }} [options={}] - Bounce configuration options
   * @returns {Promise<Record<string, any>>} Bounce metadata and encoded audio buffers
   */
  async bounce(options = {}) {
    const {
      loops = 1,
      bitDepth = 24,
      sampleRate = 44100,
      tailSeconds = 0.5,
      trimSilence = true,
      saveToWorkspace = true,
      saveToOpfs = true,
      conversationId = DEFAULT_GROUP_ID,
      filename = null,
      format = "wav",
      bitrateKbps = 192,
      onProgress = null,
      ffmpegLoader = null,
    } = options;
    const p = this.project.get();
    const bpm = p.bpm || 120;
    const totalPulses = computeProjectTotalPulses(p);
    const bouncePulses = loops * totalPulses;
    const durationSec = pulsesToSeconds(bouncePulses, bpm);
    const totalFrames = Math.ceil((durationSec + tailSeconds) * sampleRate);

    const win =
      typeof window !== "undefined"
        ? /** @type {WindowWithAudioVendors} */ (window)
        : null;
    const OfflineCtxClass =
      this.options.offlineAudioContextClass ||
      (win ? win.OfflineAudioContext || win.webkitOfflineAudioContext : null);

    if (!OfflineCtxClass) {
      throw new Error(
        "OfflineAudioContext is not supported in this environment",
      );
    }

    const offlineCtx = new OfflineCtxClass(2, totalFrames, sampleRate);

    // Build offline graph
    const masterGain = offlineCtx.createGain();
    masterGain.gain.setValueAtTime(p.master.volume ?? 0.8, 0);

    const compressor = offlineCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-3, 0);
    compressor.ratio.setValueAtTime(12, 0);

    masterGain.connect(compressor);
    compressor.connect(offlineCtx.destination);

    /** @type {Map<string, GainNode>} */
    const trackGains = new Map();
    /** @type {Map<string, StereoPannerNode>} */
    const trackPanners = new Map();
    const hasSolo = p.tracks.some((t) => t.solo);
    for (const track of p.tracks) {
      const effectiveVol =
        track.mute || (hasSolo && !track.solo) ? 0 : track.volume;
      const gain = offlineCtx.createGain();
      gain.gain.setValueAtTime(effectiveVol, 0);

      const panner =
        typeof offlineCtx.createStereoPanner === "function"
          ? offlineCtx.createStereoPanner()
          : null;

      if (panner) {
        gain.connect(panner);
        panner.pan.setValueAtTime(track.pan || 0, 0);
        panner.connect(masterGain);
        trackPanners.set(track.id, panner);
      } else {
        gain.connect(masterGain);
      }
      trackGains.set(track.id, gain);
    }

    // Configure sends in offline graph
    for (const track of p.tracks) {
      if (Array.isArray(track.sends)) {
        const gainNode = trackGains.get(track.id);
        for (const send of track.sends) {
          const targetGainNode = trackGains.get(send.targetTrackId);
          if (gainNode && targetGainNode) {
            const sendGain = offlineCtx.createGain();
            const effSendLevel =
              track.mute || (hasSolo && !track.solo) ? 0 : (send.level ?? 0);
            sendGain.gain.setValueAtTime(effSendLevel, 0);
            gainNode.connect(sendGain);
            sendGain.connect(targetGainNode);
          }
        }
      }
    }

    // Apply continuous parameter automation curves in offline graph
    for (const track of p.tracks) {
      if (!track.automation) continue;
      const gainNode = trackGains.get(track.id);
      const pannerNode = trackPanners.get(track.id);

      if (
        gainNode &&
        Array.isArray(track.automation.volume) &&
        track.automation.volume.length > 0
      ) {
        for (let l = 0; l < loops; l++) {
          const loopOffsetPulses = l * totalPulses;
          for (const pt of track.automation.volume) {
            const ptPulses = Math.round((pt.time || 0) * PPQN.Quarter);
            const when = pulsesToSeconds(loopOffsetPulses + ptPulses, bpm);
            const val =
              track.mute || (hasSolo && !track.solo) ? 0 : Number(pt.value);
            gainNode.gain.linearRampToValueAtTime(val, when);
          }
        }
      }

      if (
        pannerNode &&
        Array.isArray(track.automation.pan) &&
        track.automation.pan.length > 0
      ) {
        for (let l = 0; l < loops; l++) {
          const loopOffsetPulses = l * totalPulses;
          for (const pt of track.automation.pan) {
            const ptPulses = Math.round((pt.time || 0) * PPQN.Quarter);
            const when = pulsesToSeconds(loopOffsetPulses + ptPulses, bpm);
            pannerNode.pan.linearRampToValueAtTime(Number(pt.value), when);
          }
        }
      }
    }

    // Schedule voices using resolved notes (honoring MIDI FX, per-track Audio FX, cutoff automation, and swing)
    for (const track of p.tracks) {
      if (track.mute || (hasSolo && !track.solo)) continue;
      const gainNode = trackGains.get(track.id);
      if (!gainNode) continue;
      const fxList =
        Array.isArray(track.fx) && track.fx.length > 0
          ? track.fx
          : Array.isArray(track.params?.defaultFx)
            ? track.params.defaultFx
            : [];
      const fxChain = buildTrackFxChain(offlineCtx, gainNode, fxList, bpm);
      const trackInputNode = fxChain.input || gainNode;

      // Schedule synth/drum notes
      /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
      /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
      const resolvedNotes = resolveTrackNotes(p, track, {
        loops,
        bakeMidiFx: true,
        bakeSwing: true,
      });

      for (const note of resolvedNotes) {
        const when = pulsesToSeconds(note.position, bpm);
        let trackParams =
          note.locks && typeof note.locks === "object"
            ? { ...(track.params || {}), ...note.locks }
            : track.params;
        if ((track.automation?.cutoff?.length ?? 0) > 0) {
          const autoCutoff = automationValueAt(
            track,
            "cutoff",
            note.position % totalPulses,
            trackParams?.cutoff ?? 1200,
          );
          trackParams = { ...(trackParams || {}), cutoff: autoCutoff };
        }
        triggerInstrumentVoice(
          offlineCtx,
          trackInputNode,
          {
            trackKind: track.kind || track.type,
            trackInstrument: track.instrument || track.kind || track.type,
            trackParams,
            trackVolume: track.volume,
            trackPan: track.pan,
            note,
          },
          when,
          bpm,
        );
      }

      // Schedule audio clips on audio tracks
      if (track.kind === "audio" && Array.isArray(track.audioClips)) {
        for (let l = 0; l < loops; l++) {
          const loopOffsetPulses = l * totalPulses;
          for (const clip of track.audioClips) {
            if (clip.muted) continue;
            const clipStartPulses = Math.round((clip.time || 0) * PPQN.Quarter);
            const clipDurPulses = Math.round(
              (clip.duration || 4) * PPQN.Quarter,
            );
            const when = pulsesToSeconds(
              loopOffsetPulses + clipStartPulses,
              bpm,
            );
            const source = offlineCtx.createBufferSource();
            const cachedOfflineBuf = this._ensurePlayableAudioBuffer(
              offlineCtx,
              this._sampleCache.get(/** @type {string} */ (clip.sample)),
            );
            const sampleBuf =
              cachedOfflineBuf ||
              (offlineCtx.createBuffer
                ? offlineCtx.createBuffer(
                    2,
                    Math.max(1, Math.round(sampleRate * 0.1)),
                    sampleRate,
                  )
                : null);
            if (sampleBuf) {
              source.buffer = /** @type {AudioBuffer} */ (sampleBuf);
            }
            const { playbackRate, detuneCents } = computeClipPlaybackParams(
              clip,
              bpm,
            );
            if (playbackRate !== 1 && source.playbackRate?.setValueAtTime) {
              source.playbackRate.setValueAtTime(playbackRate, when);
            }
            if (detuneCents !== 0 && source.detune?.setValueAtTime) {
              source.detune.setValueAtTime(detuneCents, when);
            }
            const clipGain = offlineCtx.createGain();
            const durSec = pulsesToSeconds(clipDurPulses, bpm);
            scheduleClipGainAutomation(clipGain.gain, clip, when, durSec);
            source.connect(clipGain);
            clipGain.connect(gainNode);
            source.start(when, clip.offset || 0, durSec);
          }
        }
      }
    }

    const renderedBuffer = await offlineCtx.startRendering();
    /** @type {Float32Array} */
    let left = renderedBuffer.getChannelData(0);
    /** @type {Float32Array} */
    let right =
      renderedBuffer.numberOfChannels > 1
        ? renderedBuffer.getChannelData(1)
        : left;

    // Apply master FX post-processing if configured
    if (Array.isArray(p.master?.fx)) {
      for (const fx of p.master.fx) {
        if (fx.type === "maximizer") {
          const maxRes = processMaximizer(left, right, fx, sampleRate);
          left = maxRes.outLeft;
          right = maxRes.outRight;
        } else if (fx.type === "stereoTool" || fx.type === "stereo") {
          const stRes = processStereoTool(left, right, fx.width, fx.pan);
          left = stRes.outLeft;
          right = stRes.outRight;
        }
      }
    }

    if (trimSilence) {
      const minFrames = Math.ceil(durationSec * sampleRate);
      const actualFrames = audibleLength(
        [left, right],
        minFrames,
        renderedBuffer.length,
      );
      if (actualFrames < renderedBuffer.length) {
        left = left.subarray(0, actualFrames);
        right = right.subarray(0, actualFrames);
      }
    }

    const stats = peakAndRms(left);
    const requestedFormat = normalizeAudioExportFormat(format);
    const safeBitrateKbps = Math.max(
      64,
      Math.min(320, Math.round(Number(bitrateKbps) || 192)),
    );
    const wavBuffer = encodeWav(
      [
        /** @type {Float32Array<ArrayBuffer>} */ (left),
        /** @type {Float32Array<ArrayBuffer>} */ (right),
      ],
      sampleRate,
      { bitDepth },
    );

    /** @type {Uint8Array<ArrayBufferLike>} */
    let outputBytes = new Uint8Array(wavBuffer);
    let outputMime = "audio/wav";
    let outputExt = "wav";
    let engineUsed = "native";

    if (requestedFormat !== "wav") {
      const encoded = await transcodeWavWithFfmpeg(wavBuffer, {
        format: requestedFormat,
        bitrateKbps: safeBitrateKbps,
        sampleRate,
        channels: 2,
        onProgress,
        ffmpegLoader,
      });
      outputBytes = encoded.bytes;
      outputMime = encoded.mimeType;
      outputExt = encoded.extension;
      engineUsed = encoded.engineUsed;
    }

    const baseName = filename
      ? String(filename).replace(/\.(wav|mp3|ogg|opus|flac|m4a)$/i, "")
      : `${p.name || "daw"}-bounce`;
    const resolvedFilename = `${baseName}.${outputExt}`;
    const outputArrayBuffer = /** @type {ArrayBuffer} */ (
      outputBytes.buffer.slice(
        outputBytes.byteOffset,
        outputBytes.byteOffset + outputBytes.byteLength,
      )
    );

    if (saveToOpfs) {
      try {
        await writeConversationFile(
          conversationId,
          resolvedFilename,
          outputArrayBuffer,
        );
      } catch (err) {
        console.warn("Failed to write bounce to conversation files:", err);
        throw err;
      }
    }

    if (
      saveToWorkspace &&
      typeof document !== "undefined" &&
      typeof Blob !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      try {
        const blob = new Blob(
          [/** @type {Uint8Array<ArrayBuffer>} */ (outputBytes)],
          { type: outputMime },
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = resolvedFilename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (_) {}
    }

    const bounceMeta = {
      bytes: outputBytes.byteLength,
      durationSec: left.length / sampleRate,
      peakDb: stats.peakDb,
      rmsDb: stats.rmsDb,
      channels: 2,
      sampleRate,
      bitDepth,
      loops,
      format: outputExt,
      mimeType: outputMime,
      extension: outputExt,
      engineUsed,
      filename: resolvedFilename,
      ...(outputExt !== "wav" && outputExt !== "flac"
        ? { bitrateKbps: safeBitrateKbps }
        : {}),
      name: p.name,
      audioBuffer: outputArrayBuffer,
      wavBuffer,
      timestamp: new Date().toISOString(),
    };

    this._updateState({ lastBounce: bounceMeta });
    return bounceMeta;
  }

  /**
   * Renders individual per-track audio stems (and optionally master, MIDI, project JSON)
   * and packages them as a ZIP bundle.
   *
   * @param {{
   *   loops?: number,
   *   tap?: "post-fader" | "pre-fader" | "pre-fx" | string,
   *   bitDepth?: 16 | 24 | 32,
   *   sampleRate?: number,
   *   tailSeconds?: number,
   *   trimSilence?: boolean,
   *   bundleZip?: boolean,
   *   includeMaster?: boolean,
   *   includeMidi?: boolean,
   *   includeProject?: boolean,
   *   saveToWorkspace?: boolean,
   *   saveToOpfs?: boolean,
   *   conversationId?: string,
   *   filename?: string | null,
   * }} [options={}] - Stem bounce options
   * @returns {Promise<Record<string, any>>} Rendered stems metadata and optional ZIP buffer
   */
  async bounceStems(options = {}) {
    const {
      loops = 1,
      tap = "post-fader", // "post-fader" | "pre-fader" | "pre-fx"
      bitDepth = 24,
      sampleRate = 44100,
      tailSeconds = 1.0,
      trimSilence = true,
      bundleZip = true,
      includeMaster = true,
      includeMidi = true,
      includeProject = true,
      saveToWorkspace = true,
      saveToOpfs = true,
      conversationId = DEFAULT_GROUP_ID,
      filename = null,
    } = options;
    const p = this.project.get();
    const bpm = p.bpm || 120;
    const totalPulses = computeProjectTotalPulses(p);
    const bouncePulses = loops * totalPulses;
    const durationSec = pulsesToSeconds(bouncePulses, bpm);
    const totalFrames = Math.ceil((durationSec + tailSeconds) * sampleRate);
    const minFrames = Math.ceil(durationSec * sampleRate);

    const win =
      typeof window !== "undefined"
        ? /** @type {WindowWithAudioVendors} */ (window)
        : null;
    const OfflineCtxClass =
      this.options.offlineAudioContextClass ||
      (win ? win.OfflineAudioContext || win.webkitOfflineAudioContext : null);

    if (!OfflineCtxClass) {
      throw new Error(
        "OfflineAudioContext is not supported in this environment",
      );
    }

    /** @type {Array<{ name: string, trackId: string, trackName: string, bytes: number, durationSec: number, peakDb: number, rmsDb: number, bitDepth: number, wavBuffer: ArrayBuffer }>} */
    const stems = [];

    // 1. Render Master stem if requested
    if (includeMaster) {
      const masterCtx = new OfflineCtxClass(2, totalFrames, sampleRate);
      const masterGain = masterCtx.createGain();
      masterGain.gain.setValueAtTime(p.master.volume ?? 0.8, 0);

      const compressor = masterCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-3, 0);
      compressor.ratio.setValueAtTime(12, 0);

      masterGain.connect(compressor);
      compressor.connect(masterCtx.destination);

      for (const track of p.tracks) {
        if (track.mute) continue;
        const gain = masterCtx.createGain();
        const effectiveVol = tap === "pre-fader" ? 1.0 : (track.volume ?? 0.8);
        gain.gain.setValueAtTime(effectiveVol, 0);

        const panner =
          typeof masterCtx.createStereoPanner === "function"
            ? masterCtx.createStereoPanner()
            : null;

        if (panner && tap !== "pre-fader") {
          gain.connect(panner);
          panner.pan.setValueAtTime(track.pan || 0, 0);
          panner.connect(masterGain);
        } else {
          gain.connect(masterGain);
        }

        /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
        const resolvedNotes = resolveTrackNotes(p, track, {
          loops,
          bakeMidiFx: tap !== "pre-fx",
          bakeSwing: true,
        });

        for (const note of resolvedNotes) {
          const when = pulsesToSeconds(note.position, bpm);
          const trackParams =
            note.locks && typeof note.locks === "object"
              ? { ...(track.params || {}), ...note.locks }
              : track.params;
          triggerInstrumentVoice(
            masterCtx,
            gain,
            {
              trackKind: track.kind || track.type,
              trackInstrument: track.instrument || track.kind || track.type,
              trackParams,
              trackVolume: tap === "pre-fader" ? 1.0 : track.volume,
              trackPan: tap === "pre-fader" ? 0 : track.pan,
              note,
            },
            when,
            bpm,
          );
        }
      }

      const renderedMaster = await masterCtx.startRendering();
      let left = renderedMaster.getChannelData(0);
      let right =
        renderedMaster.numberOfChannels > 1
          ? renderedMaster.getChannelData(1)
          : left;

      if (trimSilence) {
        const actualFrames = audibleLength(
          [left, right],
          minFrames,
          renderedMaster.length,
        );
        if (actualFrames < renderedMaster.length) {
          left = left.subarray(0, actualFrames);
          right = right.subarray(0, actualFrames);
        }
      }

      const stats = peakAndRms(left);
      const wavBuffer = encodeWav([left, right], sampleRate, { bitDepth });

      stems.push({
        name: "00_Master.wav",
        trackId: "master",
        trackName: "Master",
        bytes: wavBuffer.byteLength,
        durationSec: left.length / sampleRate,
        peakDb: stats.peakDb,
        rmsDb: stats.rmsDb,
        bitDepth,
        wavBuffer,
      });
    }

    // 2. Render individual track stems
    for (let i = 0; i < p.tracks.length; i++) {
      const track = p.tracks[i];
      const trackCtx = new OfflineCtxClass(2, totalFrames, sampleRate);
      const gain = trackCtx.createGain();
      const effectiveVol = tap === "pre-fader" ? 1.0 : (track.volume ?? 0.8);
      gain.gain.setValueAtTime(effectiveVol, 0);

      const panner =
        typeof trackCtx.createStereoPanner === "function"
          ? trackCtx.createStereoPanner()
          : null;

      if (panner && tap !== "pre-fader") {
        gain.connect(panner);
        panner.pan.setValueAtTime(track.pan || 0, 0);
        panner.connect(trackCtx.destination);
      } else {
        gain.connect(trackCtx.destination);
      }

      const resolvedNotes = resolveTrackNotes(p, track, {
        loops,
        bakeMidiFx: tap !== "pre-fx",
        bakeSwing: true,
      });

      for (const note of resolvedNotes) {
        const when = pulsesToSeconds(note.position, bpm);
        const trackParams =
          note.locks && typeof note.locks === "object"
            ? { ...(track.params || {}), ...note.locks }
            : track.params;
        triggerInstrumentVoice(
          trackCtx,
          gain,
          {
            trackKind: track.kind || track.type,
            trackInstrument: track.instrument || track.kind || track.type,
            trackParams,
            trackVolume: tap === "pre-fader" ? 1.0 : track.volume,
            trackPan: tap === "pre-fader" ? 0 : track.pan,
            note,
          },
          when,
          bpm,
        );
      }

      const renderedTrack = await trackCtx.startRendering();
      let left = renderedTrack.getChannelData(0);
      let right =
        renderedTrack.numberOfChannels > 1
          ? renderedTrack.getChannelData(1)
          : left;

      if (trimSilence) {
        const actualFrames = audibleLength(
          [left, right],
          minFrames,
          renderedTrack.length,
        );
        if (actualFrames < renderedTrack.length) {
          left = left.subarray(0, actualFrames);
          right = right.subarray(0, actualFrames);
        }
      }

      const stats = peakAndRms(left);
      const wavBuffer = encodeWav([left, right], sampleRate, { bitDepth });
      const safeName = (track.name || `Track_${i + 1}`).replace(
        /[^a-zA-Z0-9_-]/g,
        "_",
      );
      const filename = `${String(i + 1).padStart(2, "0")}_${safeName}.wav`;

      stems.push({
        name: filename,
        trackId: track.id,
        trackName: track.name,
        bytes: wavBuffer.byteLength,
        durationSec: left.length / sampleRate,
        peakDb: stats.peakDb,
        rmsDb: stats.rmsDb,
        bitDepth,
        wavBuffer,
      });
    }

    /** @type {ArrayBuffer | null} */
    let zipBuffer = null;
    const baseProjectName = (p.name || "daw").replace(/[^a-zA-Z0-9_-]/g, "_");
    const zipName = `${baseProjectName}-stems.zip`;

    if (bundleZip) {
      /** @type {Array<{ name: string, data: ArrayBuffer | Uint8Array | string }>} */
      const zipFiles = [];
      for (const stem of stems) {
        zipFiles.push({ name: stem.name, data: stem.wavBuffer });
      }

      if (includeMidi) {
        const midiBytes = encodeMidiFile(p, {
          loops,
          bakeMidiFx: true,
          bakeSwing: true,
        });
        zipFiles.push({ name: `${baseProjectName}.mid`, data: midiBytes });
      }

      if (includeProject) {
        const jsonStr = serializeProject(p);
        zipFiles.push({
          name: `${baseProjectName}.shadow-claw-daw.json`,
          data: new TextEncoder().encode(jsonStr),
        });
      }

      zipBuffer = encodeZip(zipFiles);
      const resolvedZipName = filename || zipName;

      if (saveToOpfs && zipBuffer) {
        try {
          await writeConversationFile(
            conversationId,
            resolvedZipName,
            zipBuffer,
          );
        } catch (err) {
          console.warn("Failed to write stems to conversation files:", err);
          throw err;
        }
      }

      if (
        saveToWorkspace &&
        typeof document !== "undefined" &&
        typeof Blob !== "undefined" &&
        typeof URL !== "undefined"
      ) {
        try {
          const blob = new Blob([zipBuffer], { type: "application/zip" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = resolvedZipName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        } catch (_) {}
      }
    }

    return {
      stems,
      zipBuffer,
      zipBytes: zipBuffer ? zipBuffer.byteLength : null,
      zipName,
      durationSec,
      sampleRate,
      bitDepth,
      tap,
    };
  }

  /**
   * Renders a short offline mix segment and computes spectral/dynamics mix analysis.
   * Falls back to pure-DSP mix analysis if OfflineAudioContext is unavailable or silent.
   *
   * @param {{ durationSeconds?: number, duration?: number, sampleRate?: number }} [options={}] - Mix analysis options
   * @returns {Promise<Record<string, any>>} Mix analysis metrics
   */
  async analyzeMix(options = {}) {
    const win =
      typeof window !== "undefined"
        ? /** @type {WindowWithAudioVendors} */ (window)
        : null;
    const OfflineCtxClass =
      this.options.offlineAudioContextClass ||
      (win ? win.OfflineAudioContext || win.webkitOfflineAudioContext : null);

    if (!OfflineCtxClass) {
      const { result } = applyCommand(
        this.project.get(),
        "analyze_mix",
        options,
      );
      return /** @type {Record<string, any>} */ (result);
    }

    try {
      const p = this.project.get();
      const durSec = Math.max(
        0.2,
        Math.min(
          60.0,
          Number(options.durationSeconds || options.duration || 2.0),
        ),
      );
      const sampleRate = options.sampleRate || 44100;
      const totalFrames = Math.ceil(durSec * sampleRate);
      const offlineCtx = new OfflineCtxClass(2, totalFrames, sampleRate);

      const bpm = p.bpm || 120;
      const masterGain = offlineCtx.createGain();
      masterGain.gain.setValueAtTime(p.master?.volume ?? 0.8, 0);

      const compressor = offlineCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-3, 0);
      compressor.ratio.setValueAtTime(12, 0);

      masterGain.connect(compressor);
      compressor.connect(offlineCtx.destination);

      /** @type {Map<string, GainNode>} */
      const trackGains = new Map();
      const hasSolo = p.tracks.some((t) => t.solo);

      for (const track of p.tracks) {
        const effectiveVol =
          track.mute || (hasSolo && !track.solo) ? 0 : (track.volume ?? 0.8);
        const gain = offlineCtx.createGain();
        gain.gain.setValueAtTime(effectiveVol, 0);
        gain.connect(masterGain);
        trackGains.set(track.id, gain);

        const fxList =
          Array.isArray(track.fx) && track.fx.length > 0
            ? track.fx
            : Array.isArray(track.params?.defaultFx)
              ? track.params.defaultFx
              : [];
        const fxChain = buildTrackFxChain(offlineCtx, gain, fxList, bpm);
        const trackInputNode = fxChain.input || gain;

        /** @type {Array<DawNote & { locks?: Record<string, any> }>} */
        const resolvedNotes = resolveTrackNotes(p, track, {
          loops: 1,
          bakeMidiFx: true,
          bakeSwing: true,
        });

        for (const note of resolvedNotes) {
          const when = pulsesToSeconds(note.position, bpm);
          if (when >= durSec) continue;
          const trackParams =
            note.locks && typeof note.locks === "object"
              ? { ...(track.params || {}), ...note.locks }
              : track.params;

          triggerInstrumentVoice(
            offlineCtx,
            trackInputNode,
            {
              trackKind: track.kind || track.type,
              trackInstrument: track.instrument || track.kind || track.type,
              trackParams,
              trackVolume: track.volume,
              trackPan: track.pan,
              note,
            },
            when,
            bpm,
          );
        }
      }

      const rendered = await offlineCtx.startRendering();
      const left = rendered.getChannelData(0);
      const right = rendered.getChannelData(1);
      // If using a mock OfflineAudioContext that returns silent buffers, fall back to pure DSP reducer
      let maxSample = 0;
      for (let i = 0; i < left.length; i += 16) {
        const a = Math.abs(left[i]);
        if (a > maxSample) maxSample = a;
      }
      if (
        maxSample < 1e-6 &&
        p.tracks.some((t) => (t.notes?.length || 0) > 0)
      ) {
        const { result } = applyCommand(p, "analyze_mix", options);
        return /** @type {Record<string, any>} */ (result);
      }
      const analysis = analyzeAudioBuffer({ left, right, sampleRate });
      return {
        ...analysis,
        project: p.name || "Untitled",
        durationSeconds: durSec,
      };
    } catch {
      const { result } = applyCommand(
        this.project.get(),
        "analyze_mix",
        options,
      );
      return /** @type {Record<string, any>} */ (result);
    }
  }

  /**
   * Exports the current project as a Standard MIDI File (.mid).
   *
   * @param {{
   *   format?: number,
   *   division?: number,
   *   loops?: boolean | number,
   *   bakeMidiFx?: boolean,
   *   bakeSwing?: boolean,
   *   filename?: string,
   *   conversationId?: string,
   *   saveToOpfs?: boolean,
   *   saveToWorkspace?: boolean,
   * }} [options={}] - MIDI export options
   * @returns {{ name: string, bytes: number, buffer: Uint8Array, conversationId: string }} Export metadata and bytes
   */
  exportMidi(options = {}) {
    const p = this.project.get();
    const midiBytes = encodeMidiFile(p, options);
    const baseName = (p.name || "daw").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = options.filename || `${baseName}.mid`;
    const conversationId = options.conversationId || DEFAULT_GROUP_ID;

    if (options.saveToOpfs !== false) {
      try {
        writeConversationFile(conversationId, filename, midiBytes);
      } catch (err) {
        console.warn("Failed to write MIDI to conversation files:", err);
      }
    }

    if (
      options.saveToWorkspace !== false &&
      typeof document !== "undefined" &&
      typeof Blob !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      try {
        const blob = new Blob(
          [/** @type {Uint8Array<ArrayBuffer>} */ (midiBytes)],
          { type: "audio/midi" },
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (_) {}
    }

    return {
      name: filename,
      bytes: midiBytes.byteLength,
      buffer: midiBytes,
      conversationId,
    };
  }

  /**
   * Imports a Standard MIDI File buffer as a new project or into a specific track.
   *
   * @param {ArrayBuffer | Uint8Array} input - Raw SMF binary bytes
   * @param {{ title?: string, targetTrackId?: string }} [options={}] - MIDI import options
   * @returns {Promise<Record<string, any>> | { ok: boolean, project: EngineProject }} Import result
   */
  importMidi(input, options = {}) {
    const imported = /** @type {EngineProject} */ (
      /** @type {unknown} */ (midiToProject(input, options))
    );
    if (options.targetTrackId) {
      // Find track notes and update only target track
      const sourceNotes = imported.tracks[0]?.notes || [];
      return this.sendCommand("set_notes", {
        trackId: options.targetTrackId,
        notes: sourceNotes,
      });
    }

    this.history.push(this.project.get());
    this.project.set(imported);
    this._ensureValidSelectedTrack(imported);
    this._updateGraph();
    this._persistProject(imported);
    this._updateState({
      trackCount: imported.tracks.length,
      bpm: imported.bpm,
    });
    return { ok: true, project: imported };
  }

  /**
   * Exports the project as `.dawproject` or `.shadow-claw-daw.json`.
   *
   * @param {{
   *   format?: "json" | "dawproject" | string,
   *   filename?: string,
   *   conversationId?: string,
   *   saveToOpfs?: boolean,
   *   saveToWorkspace?: boolean,
   *   loops?: number,
   *   bakeMidiFx?: boolean,
   *   bakeSwing?: boolean,
   *   bouncedStems?: Record<string, Uint8Array | ArrayBuffer | string>,
   * }} [options={}] - Project export options
   * @returns {Record<string, any>} Export metadata and encoded content/buffer
   */
  exportProject(options = {}) {
    const p = this.project.get();
    const baseName = (p.name || "daw").replace(/[^a-zA-Z0-9_-]/g, "_");
    const conversationId = options.conversationId || DEFAULT_GROUP_ID;

    if (options.format === "dawproject") {
      const zipBuffer = encodeDawProject(p, options);
      const filename = options.filename || `${baseName}.dawproject`;

      if (options.saveToOpfs !== false) {
        try {
          writeConversationFile(conversationId, filename, zipBuffer);
        } catch (_) {}
      }

      if (
        options.saveToWorkspace !== false &&
        typeof document !== "undefined" &&
        typeof Blob !== "undefined" &&
        typeof URL !== "undefined"
      ) {
        try {
          const blob = new Blob([zipBuffer], { type: "application/zip" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        } catch (_) {}
      }

      return {
        name: filename,
        buffer: zipBuffer,
        bytes: zipBuffer.byteLength,
        format: "dawproject",
        conversationId,
      };
    }

    const jsonStr = serializeProject(p);
    const filename = options.filename || `${baseName}.shadow-claw-daw.json`;

    if (options.saveToOpfs !== false) {
      try {
        writeConversationFile(conversationId, filename, jsonStr);
      } catch (_) {}
    }

    if (
      options.saveToWorkspace !== false &&
      typeof document !== "undefined" &&
      typeof Blob !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      try {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (_) {}
    }

    return {
      name: filename,
      content: jsonStr,
      bytes: new TextEncoder().encode(jsonStr).byteLength,
      format: "json",
      conversationId,
    };
  }

  /**
   * Saves the project to conversation storage (OPFS) and optionally downloads a copy.
   *
   * @param {{
   *   conversationId?: string,
   *   format?: "json" | "dawproject" | string,
   *   saveToOpfs?: boolean,
   *   filename?: string,
   *   download?: boolean,
   *   loops?: number,
   *   bakeMidiFx?: boolean,
   *   bakeSwing?: boolean,
   *   bouncedStems?: Record<string, Uint8Array | ArrayBuffer | string>,
   * }} [options={}] - Save options
   * @returns {Promise<Record<string, any>>} Save result metadata
   */
  async saveProject(options = {}) {
    const p = this.project.get();
    const baseName = (p.name || "daw").replace(/[^a-zA-Z0-9_-]/g, "_");
    const conversationId = options.conversationId || DEFAULT_GROUP_ID;
    const format = options.format || "json";
    const saveToOpfs = options.saveToOpfs !== false;
    let filename = options.filename;
    /** @type {ArrayBuffer | string} */
    let data;
    let bytes = 0;

    if (format === "dawproject") {
      filename = filename || `${baseName}.dawproject`;
      data = encodeDawProject(p, options);
      bytes = data.byteLength;
    } else {
      filename = filename || `${baseName}.shadow-claw-daw.json`;
      data = serializeProject(p);
      bytes = new TextEncoder().encode(data).byteLength;
    }

    /** @type {Awaited<ReturnType<typeof writeConversationFile>> | null} */
    let fsResult = null;
    if (saveToOpfs) {
      fsResult = await writeConversationFile(conversationId, filename, data);
    }

    if (
      options.download &&
      typeof document !== "undefined" &&
      typeof Blob !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      try {
        const mime =
          format === "dawproject" ? "application/zip" : "application/json";
        const blob = new Blob([data], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch (_) {}
    }

    return {
      ok: true,
      name: filename,
      conversationId,
      bytes,
      format,
      fsResult,
    };
  }

  /**
   * Loads a project or MIDI file from conversation storage (OPFS).
   *
   * @param {{ conversationId?: string, filename?: string, title?: string, targetTrackId?: string }} [options={}] - Load options
   * @returns {Promise<Record<string, any>>} Loaded project result
   */
  async loadProjectFromFs(options = {}) {
    const conversationId = options.conversationId || DEFAULT_GROUP_ID;
    const filename = options.filename;
    if (!filename) {
      throw new Error("loadProjectFromFs requires a filename");
    }

    const fileData = await readConversationFile(conversationId, filename);
    const lowerName = filename.toLowerCase();

    if (lowerName.endsWith(".mid") || lowerName.endsWith(".midi")) {
      return this.importMidi(fileData.buffer, options);
    }

    return await this.importProjectFile(
      fileData.buffer || fileData.text,
      options,
    );
  }

  /**
   * Lists available ShadowClaw conversations.
   *
   * @returns {Promise<any[]>}
   */
  async listConversations() {
    return await listConversations();
  }

  /**
   * Lists files saved in a conversation's storage directory.
   *
   * @param {string} [conversationId=DEFAULT_GROUP_ID] - Conversation ID
   * @returns {Promise<any[]>}
   */
  async listConversationFiles(conversationId = DEFAULT_GROUP_ID) {
    return await listConversationFiles(conversationId);
  }

  /**
   * Imports a project from `.dawproject` bytes, SMF MIDI bytes, JSON string, or plain object.
   *
   * @param {ArrayBuffer | Uint8Array | string | Record<string, any>} contentOrBuffer - Project file content or buffer
   * @param {Record<string, any>} [options={}] - Import options
   * @returns {Promise<Record<string, any>>} Import result containing loaded project
   */
  async importProjectFile(contentOrBuffer, options = {}) {
    /** @type {EngineProject} */
    let imported;

    if (
      contentOrBuffer instanceof Uint8Array ||
      contentOrBuffer instanceof ArrayBuffer
    ) {
      const u8 =
        contentOrBuffer instanceof Uint8Array
          ? contentOrBuffer
          : new Uint8Array(contentOrBuffer);
      // Check for ZIP magic 'PK' (0x50, 0x4B)
      if (u8.length >= 2 && u8[0] === 0x50 && u8[1] === 0x4b) {
        imported = /** @type {EngineProject} */ (
          /** @type {unknown} */ (
            await decodeDawProject(contentOrBuffer, options)
          )
        );
      } else if (
        u8.length >= 4 &&
        u8[0] === 0x4d &&
        u8[1] === 0x54 &&
        u8[2] === 0x68 &&
        u8[3] === 0x64
      ) {
        // SMF MIDI magic 'MThd'
        return this.importMidi(contentOrBuffer, options);
      } else {
        const jsonStr = new TextDecoder().decode(contentOrBuffer);
        imported = deserializeProject(jsonStr);
      }
    } else if (typeof contentOrBuffer === "string") {
      imported = deserializeProject(contentOrBuffer);
    } else if (
      typeof contentOrBuffer === "object" &&
      contentOrBuffer !== null
    ) {
      imported = deserializeProject(JSON.stringify(contentOrBuffer));
    } else {
      throw new Error("Invalid project file content");
    }

    this.history.push(this.project.get());
    this.project.set(imported);
    this._ensureValidSelectedTrack(imported);
    this._updateGraph();
    this._persistProject(imported);
    this._updateState({
      trackCount: imported.tracks.length,
      bpm: imported.bpm,
    });
    return { ok: true, project: imported };
  }

  /**
   * Executes a DAW engine or project-reducer command by name.
   *
   * @param {string} name - Command identifier
   * @param {Record<string, any>} [params={}] - Command parameters
   * @returns {Promise<Record<string, any>>} Command execution result
   */
  async sendCommand(name, params = {}) {
    if (name === "play") {
      await this.play();
      return { ok: true, state: this.getState() };
    }
    if (name === "stop") {
      await this.stop();
      return { ok: true, state: this.getState() };
    }
    if (name === "panic") {
      this.panic();
      return { ok: true, state: this.getState() };
    }
    if (name === "bounce") {
      const meta = await this.bounce(params);
      return { ok: true, bounce: meta };
    }
    if (name === "bounce_stems") {
      const stemsResult = await this.bounceStems(params);
      return { ok: true, ...stemsResult };
    }
    if (name === "export_midi") {
      const midiResult = this.exportMidi(params);
      return { ok: true, ...midiResult };
    }
    if (name === "import_midi") {
      return this.importMidi(params.buffer || params.data, params);
    }
    if (name === "export_project") {
      const projResult = this.exportProject(params);
      return { ok: true, ...projResult };
    }
    if (name === "save_project") {
      return await this.saveProject(params);
    }
    if (name === "load_project" && params.filename) {
      return await this.loadProjectFromFs(params);
    }
    if (name === "list_conversations") {
      const conversations = await this.listConversations();
      return { ok: true, conversations };
    }
    if (name === "list_files") {
      const files = await this.listConversationFiles(params.conversationId);
      return { ok: true, files };
    }
    if (name === "import_project") {
      if (params.filename && !params.content && !params.data) {
        return await this.loadProjectFromFs(params);
      }
      return this.importProjectFile(params.content || params.data, params);
    }
    if (name === "import_audio") {
      return await this.importAudioFile(
        params.trackId,
        params.buffer || params.data || params.file,
        params,
      );
    }
    if (name === "process_audio_clip") {
      return await this.processAudioClip(params);
    }
    if (name === "generate_audio_clip") {
      return await this.generateAudioClip(params);
    }
    if (name === "analyze_audio_clip") {
      return await this.analyzeAudioClip(params);
    }
    if (name === "split_at_silences") {
      return await this.splitClipAtSilences(params);
    }
    if (name === "list_labels") {
      return /** @type {Record<string, any>} */ (
        applyCommand(this.project.get(), name, params).result
      );
    }
    if (name === "undo") {
      const prev = this.history.undo();
      if (!prev) return { ok: false, message: "Nothing to undo" };
      this.project.set(prev);
      this._ensureValidSelectedTrack(prev);
      this._updateGraph();
      this._persistProject(prev);
      this._updateState({ trackCount: prev.tracks.length });
      return { ok: true, undone: true, project: prev };
    }

    if (name === "describe_arrangement") {
      const { result } = applyCommand(this.project.get(), name, params);
      return /** @type {Record<string, any>} */ (result);
    }

    if (name === "analyze_mix") {
      return await this.analyzeMix(params);
    }

    if (
      name === "reset_project" ||
      name === "new_project" ||
      name === "compose_song" ||
      (name === "reset" && (!params.scope || params.scope === "project"))
    ) {
      if (this.state.get().playing) {
        await this.stop();
      }
      this.panic();
      this.history.clear();
      this._lastSchedulePpqn = 0;
      this._lastScheduleAudioTime = 0;

      const { project: next, result } = applyCommand(
        this.project.get(),
        name,
        params,
      );
      this.project.set(next);
      this._ensureValidSelectedTrack(next);
      this._updateGraph();
      this._persistProject(next);
      this._updateState({
        playing: false,
        positionPpqn: 0,
        bar: 1,
        beat: 1,
        step: 0,
        bpm: next.bpm,
        trackCount: next.tracks.length,
        lastError: null,
      });

      return /** @type {Record<string, any>} */ (result);
    }

    // Mutating commands: snapshot current project before applying
    const current = this.project.get();
    this.history.push(current);

    if (
      name === "set_transport" &&
      params &&
      params.bpm !== undefined &&
      this.state.get().playing
    ) {
      const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;
      this._reanchorPlaybackClock(nowAudio, current.bpm || 120);
    }

    // If changing preset, instrument, or track params, stop active voices on that track
    if (
      (name === "apply_preset" ||
        name === "set_instrument" ||
        name === "set_track_params") &&
      params.trackId
    ) {
      for (const voice of this._activeVoices) {
        if ("trackId" in voice && voice.trackId === params.trackId) {
          try {
            if (typeof voice.stop === "function") voice.stop(0);
            if (
              "disconnect" in voice &&
              typeof voice.disconnect === "function"
            ) {
              voice.disconnect();
            }
          } catch (_) {}
          this._activeVoices.delete(voice);
        }
      }
    }

    const { project: next, result } = applyCommand(current, name, params);
    this.project.set(next);
    this._ensureValidSelectedTrack(next);
    if (
      name !== "toggle_step" &&
      name !== "write_notes" &&
      name !== "remove_notes" &&
      name !== "clear_notes" &&
      name !== "toggle_note" &&
      name !== "set_note_velocity"
    ) {
      this._updateGraph();
    }
    this._schedulePersistProject(next);
    this._updateState({ trackCount: next.tracks.length });

    return /** @type {Record<string, any>} */ (result);
  }

  /**
   * Smoothly ramps an AudioParam to a target value.
   *
   * @param {AudioParam | null | undefined} param
   * @param {number} val
   * @param {number} now
   * @param {number} [timeConstant=0.012]
   * @returns {void}
   */
  _rampAudioParam(param, val, now, timeConstant = 0.012) {
    if (!param) return;
    if (typeof param.setTargetAtTime === "function") {
      param.setTargetAtTime(val, now, timeConstant);
    } else if (typeof param.setValueAtTime === "function") {
      param.setValueAtTime(val, now);
    }
  }

  /**
   * Applies live parameter updates to a track without pushing an undo snapshot until committed.
   *
   * @param {string} trackId - Target track ID
   * @param {Record<string, any>} [patch={}] - Live parameter patch
   * @returns {void}
   */
  setLiveTrackParam(trackId, patch = {}) {
    const p = this.project.get();
    const idx = p.tracks.findIndex((t) => t.id === trackId);
    if (idx === -1) return;

    if (!this._liveGestureBaseProject) {
      this._liveGestureBaseProject = structuredClone(p);
    }

    const track = p.tracks[idx];
    if (patch.volume !== undefined) {
      track.volume = Math.max(0, Math.min(1.5, Number(patch.volume)));
    }
    if (patch.pan !== undefined) {
      track.pan = Math.max(-1, Math.min(1, Number(patch.pan)));
    }
    if (patch.params && typeof patch.params === "object") {
      track.params = { ...(track.params || {}), ...patch.params };
    }
    if (patch.mute !== undefined) track.mute = Boolean(patch.mute);
    if (patch.solo !== undefined) track.solo = Boolean(patch.solo);
    if (patch.recordArm !== undefined)
      track.recordArm = Boolean(patch.recordArm);
    if (patch.armed !== undefined) track.recordArm = Boolean(patch.armed);

    if (this.ctx && this.graph) {
      const now = this.ctx.currentTime;
      const hasSolo = p.tracks.some((t) => t.solo);
      if (patch.solo !== undefined) {
        for (const t of p.tracks) {
          const tNodes = this.graph.tracks.get(t.id);
          if (!tNodes) continue;
          const vol = t.mute || (hasSolo && !t.solo) ? 0 : (t.volume ?? 0.8);
          this._rampAudioParam(tNodes.gain?.gain, vol, now, 0.012);
        }
      }
      const nodes = this.graph.tracks.get(trackId);
      if (nodes) {
        const effectiveVol =
          track.mute || (hasSolo && !track.solo) ? 0 : (track.volume ?? 0.8);
        this._rampAudioParam(nodes.gain?.gain, effectiveVol, now, 0.012);
        this._rampAudioParam(nodes.panner?.pan, track.pan ?? 0, now, 0.012);
      }

      if (patch.params) {
        for (const voice of this._activeVoices) {
          if (
            "trackId" in voice &&
            voice.trackId === trackId &&
            "updateParams" in voice &&
            typeof voice.updateParams === "function"
          ) {
            voice.updateParams(track.params, now);
          }
        }
      }
    }

    this.liveRevision.set((this.liveRevision.get() || 0) + 1);
  }

  /**
   * Commits any pending live track parameter gesture to undo history and persists it.
   *
   * @param {string} trackId - Track ID whose gesture is being committed
   * @returns {{ ok: boolean, noop?: boolean, trackId?: string }} Commit status
   */
  commitLiveTrackParam(trackId) {
    const base = this._liveGestureBaseProject;
    this._liveGestureBaseProject = null;
    if (!base) return { ok: true, noop: true };

    const p = this.project.get();
    this.history.push(base);
    this.project.set({ ...p, tracks: [...p.tracks] });
    this._schedulePersistProject(this.project.get());
    return { ok: true, trackId };
  }

  /**
   * Applies live parameter updates to the master bus without pushing an undo snapshot until committed.
   *
   * @param {Record<string, any>} [patch={}] - Master parameter patch
   * @returns {void}
   */
  setLiveMasterParam(patch = {}) {
    const p = this.project.get();
    if (!this._liveGestureBaseProject) {
      this._liveGestureBaseProject = structuredClone(p);
    }
    const master = { ...(p.master || {}), ...patch };
    p.master = master;
    if (this.ctx && this.graph?.masterGain && patch.volume !== undefined) {
      this._rampAudioParam(
        this.graph.masterGain.gain,
        Math.max(0, Math.min(1.5, Number(patch.volume))),
        this.ctx.currentTime,
        0.012,
      );
    }
    this.liveRevision.set((this.liveRevision.get() || 0) + 1);
  }

  /**
   * Commits any pending live master parameter gesture to undo history and persists it.
   *
   * @returns {{ ok: boolean, noop?: boolean }} Commit status
   */
  commitLiveMasterParam() {
    const base = this._liveGestureBaseProject;
    this._liveGestureBaseProject = null;
    if (!base) return { ok: true, noop: true };

    const p = this.project.get();
    this.history.push(base);
    this.project.set({ ...p });
    this._schedulePersistProject(this.project.get());
    return { ok: true };
  }

  /**
   * Applies live transport parameter updates (BPM, swing) without pushing an undo snapshot until committed.
   *
   * @param {{ bpm?: number, swing?: number }} [patch={}] - Transport parameter patch
   * @returns {void}
   */
  setLiveTransportParam(patch = {}) {
    const p = this.project.get();
    if (!this._liveGestureBaseProject) {
      this._liveGestureBaseProject = structuredClone(p);
    }
    if (patch.bpm !== undefined) {
      const nextBpm = Math.max(20, Math.min(300, Number(patch.bpm)));
      if (this.state.get().playing && nextBpm !== p.bpm) {
        const nowAudio = this.ctx ? this.ctx.currentTime : Date.now() / 1000;
        this._reanchorPlaybackClock(nowAudio, p.bpm || 120);
      }
      p.bpm = nextBpm;
      this._updateState({ bpm: nextBpm });
    }
    if (patch.swing !== undefined) {
      const rawSwing = Number(patch.swing);
      const normalized = rawSwing > 1 ? rawSwing / 100 : rawSwing;
      p.swing = Math.max(0, Math.min(0.5, normalized));
    }
    this.liveRevision.set((this.liveRevision.get() || 0) + 1);
  }

  /**
   * Commits any pending live transport parameter gesture to undo history and persists it.
   *
   * @returns {{ ok: boolean, noop?: boolean }} Commit status
   */
  commitLiveTransportParam() {
    const base = this._liveGestureBaseProject;
    this._liveGestureBaseProject = null;
    if (!base) return { ok: true, noop: true };

    const p = this.project.get();
    this.history.push(base);
    this.project.set({ ...p });
    this._schedulePersistProject(this.project.get());
    return { ok: true };
  }

  /**
   * Resets the current project via the `reset_project` command.
   *
   * @param {Record<string, any>} [options={}] - Reset options
   * @returns {Promise<Record<string, any>>} Command result
   */
  async resetProject(options = {}) {
    return await this.sendCommand("reset_project", options);
  }

  /**
   * Creates a new project via the `new_project` command.
   *
   * @param {Record<string, any>} [options={}] - New project options (e.g., template, title)
   * @returns {Promise<Record<string, any>>} Command result
   */
  async newProject(options = {}) {
    return await this.sendCommand("new_project", options);
  }

  /**
   * Checks whether a sample key is cached in the engine's sample store.
   *
   * @param {string} name - Sample key
   * @returns {boolean} True if cached
   */
  hasSample(name) {
    return this._sampleCache.has(name);
  }

  /**
   * Retrieves a cached sample buffer by key.
   *
   * @param {string} name - Sample key
   * @returns {AudioBuffer | CachedSampleBuffer | undefined} Cached sample buffer if present
   */
  getSample(name) {
    return this._sampleCache.get(name);
  }

  /**
   * Decodes and caches an audio sample buffer under the given key.
   *
   * @param {string} name - Sample cache key
   * @param {AudioBuffer | CachedSampleBuffer | ArrayBuffer | ArrayBufferView} bufferOrAudioBuffer - Encoded audio bytes or decoded buffer
   * @returns {Promise<{ name: string, durationSec: number, sampleRate: number, numberOfChannels: number }>} Sample metadata
   */
  async loadSample(name, bufferOrAudioBuffer) {
    if (!name) throw new Error("Sample name is required");
    /** @type {AudioBuffer | CachedSampleBuffer | null} */
    let audioBuffer = null;
    if (
      bufferOrAudioBuffer &&
      "getChannelData" in bufferOrAudioBuffer &&
      typeof bufferOrAudioBuffer.getChannelData === "function"
    ) {
      audioBuffer = bufferOrAudioBuffer;
    } else if (
      bufferOrAudioBuffer instanceof ArrayBuffer ||
      ArrayBuffer.isView(bufferOrAudioBuffer)
    ) {
      const rawBuf =
        bufferOrAudioBuffer instanceof ArrayBuffer
          ? bufferOrAudioBuffer
          : bufferOrAudioBuffer.buffer.slice(
              bufferOrAudioBuffer.byteOffset,
              bufferOrAudioBuffer.byteOffset + bufferOrAudioBuffer.byteLength,
            );
      const arrayBuf = /** @type {ArrayBuffer} */ (rawBuf);
      if (this.ctx && typeof this.ctx.decodeAudioData === "function") {
        try {
          audioBuffer = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        } catch (decodeErr) {
          const wavFallback = decodeWavPcmFallback(arrayBuf);
          if (wavFallback) {
            const channels = Array.from(
              { length: Math.max(1, wavFallback.numberOfChannels || 1) },
              (_, ch) => wavFallback.getChannelData(ch),
            );
            audioBuffer = this._channelsToAudioBuffer(
              channels,
              wavFallback.sampleRate,
            );
          } else {
            throw decodeErr;
          }
        }
      } else {
        audioBuffer = decodeWavPcmFallback(arrayBuf);
        if (!audioBuffer) {
          const pcm = new Float32Array(44100);
          audioBuffer = {
            numberOfChannels: 1,
            length: pcm.length,
            sampleRate: 44100,
            duration: 1.0,
            getChannelData: () => pcm,
          };
        }
      }
    } else {
      throw new Error("Invalid buffer provided to loadSample");
    }

    this._sampleCache.set(name, audioBuffer);
    const durationSec =
      audioBuffer.duration ||
      audioBuffer.length / (audioBuffer.sampleRate || 44100);
    return {
      name,
      durationSec,
      sampleRate: audioBuffer.sampleRate || 44100,
      numberOfChannels: audioBuffer.numberOfChannels || 1,
    };
  }

  /**
   * Imports an audio file, base64 payload, or ArrayBuffer onto an audio track as a clip.
   *
   * @param {string | null | undefined} trackId - Target audio track ID (auto-selects or creates if omitted)
   * @param {File | ArrayBuffer | ArrayBufferView | string} fileOrBuffer - Audio file, base64 string, or binary buffer
   * @param {{ name?: string, time?: number }} [options={}] - Clip placement and name options
   * @returns {Promise<Record<string, any>>} Import result with trackId, clipId, clip, and sampleInfo
   */
  async importAudioFile(
    trackId,
    fileOrBuffer,
    { name = undefined, time = 0 } = {},
  ) {
    /** @type {ArrayBuffer | Uint8Array | ArrayBufferView} */
    let rawBuffer;
    let fileName = name;
    if (typeof File !== "undefined" && fileOrBuffer instanceof File) {
      fileName = fileName || fileOrBuffer.name;
      rawBuffer = await fileOrBuffer.arrayBuffer();
    } else if (typeof fileOrBuffer === "string") {
      rawBuffer = decodeBase64AudioBytes(fileOrBuffer);
      fileName = fileName || `sample_${Date.now().toString(36)}.wav`;
    } else if (
      fileOrBuffer instanceof ArrayBuffer ||
      ArrayBuffer.isView(fileOrBuffer)
    ) {
      rawBuffer = fileOrBuffer;
      fileName = fileName || `sample_${Date.now().toString(36)}`;
    } else {
      throw new Error("Invalid audio file or buffer");
    }

    const p = this.project.get();
    /** @type {EngineTrack | undefined} */
    let targetTrack = trackId
      ? p.tracks.find((t) => t.id === trackId)
      : p.tracks.find(
          (t) => t.id === this.selectedTrackId.get() && t.kind === "audio",
        ) || p.tracks.find((t) => t.kind === "audio");

    if (!targetTrack) {
      if (trackId) {
        throw new Error(`Track not found: ${trackId}`);
      }
      const addRes = await this.sendCommand("add_track", {
        kind: "audio",
        name: "Imported Audio",
      });
      targetTrack = this.project
        .get()
        .tracks.find((t) => t.id === addRes.trackId);
      if (!targetTrack) {
        throw new Error("Failed to create audio track for import");
      }
    }

    const sampleKey = `sample_${Date.now().toString(36)}_${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const info = await this.loadSample(sampleKey, rawBuffer);

    // Convert seconds to beats based on project bpm
    const bpm = this.project.get().bpm || 120;
    const durationBeats = Math.max(
      0.5,
      Number(((info.durationSec * bpm) / 60).toFixed(2)),
    );

    // Send add_audio_clip command
    const res = await this.sendCommand("add_audio_clip", {
      trackId: targetTrack.id,
      clip: {
        name: fileName,
        sample: sampleKey,
        time: Number(time),
        duration: durationBeats,
        offset: 0,
        gain: 1.0,
      },
    });

    return {
      ok: true,
      trackId: targetTrack.id,
      clipId: res.clipId,
      clip: res.clip,
      sampleInfo: info,
    };
  }

  /**
   * Converts a fallback buffer to a native AudioBuffer when running against a real AudioContext.
   *
   * @param {AudioContextLike} ctx
   * @param {AudioBuffer | CachedSampleBuffer | undefined} sampleBuf
   * @param {string | null} [cacheKey=null]
   * @returns {AudioBuffer | CachedSampleBuffer | undefined}
   */
  _ensurePlayableAudioBuffer(ctx, sampleBuf, cacheKey = null) {
    if (!sampleBuf) return sampleBuf;
    const needsNativeAudioBuffer =
      typeof AudioBuffer !== "undefined" && !(sampleBuf instanceof AudioBuffer);
    if (
      needsNativeAudioBuffer &&
      ctx &&
      typeof ctx.createBuffer === "function" &&
      typeof sampleBuf.getChannelData === "function"
    ) {
      const numChannels = Math.max(1, sampleBuf.numberOfChannels || 1);
      const length = Math.max(1, sampleBuf.length || 1);
      const sr = sampleBuf.sampleRate || ctx.sampleRate || 44100;
      const nativeBuf = ctx.createBuffer(numChannels, length, sr);
      for (let ch = 0; ch < numChannels; ch++) {
        const srcCh = sampleBuf.getChannelData(ch);
        if (srcCh) {
          nativeBuf.getChannelData(ch).set(srcCh);
        }
      }
      if (cacheKey && ctx === this.ctx) {
        this._sampleCache.set(cacheKey, nativeBuf);
      }
      return nativeBuf;
    }
    return sampleBuf;
  }

  /**
   * Wraps raw Float32Array channels into an AudioBuffer or fallback sample buffer.
   *
   * @param {Float32Array[]} channels
   * @param {number} [sampleRate=44100]
   * @returns {AudioBuffer | CachedSampleBuffer}
   */
  _channelsToAudioBuffer(channels, sampleRate = 44100) {
    const numChannels = Math.max(1, channels.length);
    const length = channels[0]?.length || 1;
    const sr = sampleRate || this.ctx?.sampleRate || 44100;
    if (this.ctx && typeof this.ctx.createBuffer === "function") {
      const buf = this.ctx.createBuffer(numChannels, length, sr);
      for (let ch = 0; ch < numChannels; ch++) {
        buf.getChannelData(ch).set(channels[ch]);
      }
      return buf;
    }
    const copies = channels.map((c) => new Float32Array(c));
    return {
      numberOfChannels: numChannels,
      length,
      sampleRate: sr,
      duration: length / sr,
      getChannelData: (ch = 0) => copies[ch] || copies[0],
    };
  }

  /**
   * Applies destructive DSP processing or noise profile capture to an audio clip or sub-range.
   *
   * @param {{
   *   trackId?: string,
   *   clipId?: string,
   *   effect?: string,
   *   params?: Record<string, any>,
   *   startSec?: number | null,
   *   endSec?: number | null,
   * }} [options={}] - Audio processing parameters
   * @returns {Promise<Record<string, any>>} Processing result metadata
   */
  async processAudioClip({
    trackId = "",
    clipId = "",
    effect = "",
    params = {},
    startSec = null,
    endSec = null,
  } = {}) {
    const p = this.project.get();
    const track = p.tracks.find((t) => t.id === trackId);
    if (!track) throw new Error(`Track not found: ${trackId}`);
    const clip = (track.audioClips || []).find((c) => c.id === clipId);
    if (!clip) throw new Error(`Audio clip not found: ${clipId}`);

    const sourceBuf = this._sampleCache.get(
      /** @type {string} */ (clip.sample),
    );
    if (!sourceBuf) {
      throw new Error(
        `Sample buffer not found for clip ${clipId}: ${clip.sample}`,
      );
    }

    const sr = sourceBuf.sampleRate || this.ctx?.sampleRate || 44100;
    const numCh = sourceBuf.numberOfChannels || 1;
    const fullChannels = Array.from(
      { length: numCh },
      (_, i) => new Float32Array(sourceBuf.getChannelData(i)),
    );
    const totalLen = fullChannels[0]?.length || 0;

    const hasRange =
      (startSec !== null && startSec !== undefined) ||
      (endSec !== null && endSec !== undefined);

    if (String(effect || "").toLowerCase() === "noise_profile") {
      let sampleForProfile = fullChannels;
      if (hasRange && totalLen > 0) {
        const sFrame = Math.max(
          0,
          Math.min(totalLen, Math.round((Number(startSec) || 0) * sr)),
        );
        const eFrame =
          endSec !== null && endSec !== undefined
            ? Math.max(
                sFrame,
                Math.min(totalLen, Math.round(Number(endSec) * sr)),
              )
            : totalLen;
        sampleForProfile = fullChannels.map((ch) => ch.slice(sFrame, eFrame));
      }
      const profile = captureNoiseProfile(sampleForProfile, {
        ...params,
        sampleRate: sr,
      });
      this._noiseProfile = profile;
      return {
        ok: true,
        trackId,
        clipId,
        effect: "noise_profile",
        profileCaptured: true,
        fftSize: profile.fftSize,
        frameCount: profile.frameCount,
      };
    }

    const effectiveParams =
      effect === "bake_fades"
        ? { ...params, clip }
        : effect === "noise_reduction"
          ? {
              ...params,
              noiseProfile: params.noiseProfile || this._noiseProfile,
            }
          : params;

    let result;
    if (hasRange && totalLen > 0) {
      const sFrame = Math.max(
        0,
        Math.min(totalLen, Math.round((Number(startSec) || 0) * sr)),
      );
      const eFrame =
        endSec !== null && endSec !== undefined
          ? Math.max(
              sFrame,
              Math.min(totalLen, Math.round(Number(endSec) * sr)),
            )
          : totalLen;
      const sliced = fullChannels.map((ch) => ch.slice(sFrame, eFrame));
      result = processAudioChannels(sliced, effect, effectiveParams, sr);
      const stitched = fullChannels.map((origCh, c) => {
        const processed = result.channels[c] || result.channels[0];
        const prefixLen = sFrame;
        const suffixLen = totalLen - eFrame;
        const out = new Float32Array(prefixLen + processed.length + suffixLen);
        out.set(origCh.subarray(0, sFrame), 0);
        out.set(processed, sFrame);
        out.set(origCh.subarray(eFrame, totalLen), sFrame + processed.length);
        return out;
      });
      result = { channels: stitched, meta: result.meta };
    } else {
      result = processAudioChannels(fullChannels, effect, effectiveParams, sr);
    }

    const baseKey = String(clip.sample || "sample").split("__")[0];
    const sampleKey = `${baseKey}__${effect}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const newBuf = this._channelsToAudioBuffer(result.channels, sr);
    this._sampleCache.set(sampleKey, newBuf);

    const bpm = this.project.get().bpm || 120;
    /** @type {Record<string, any>} */
    const patch = { sample: sampleKey };
    if (newBuf.length !== totalLen && totalLen > 0) {
      patch.duration = Math.max(
        0.0625,
        Number((((newBuf.length / sr) * bpm) / 60).toFixed(4)),
      );
    }
    if (effect === "bake_fades") {
      patch.fadeIn = 0;
      patch.fadeOut = 0;
      patch.gainEnvelope = [];
      patch.gain = 1.0;
    }

    const updated = await this.sendCommand("set_audio_clip", {
      trackId,
      clipId,
      patch,
    });

    return {
      ok: true,
      trackId,
      clipId,
      effect,
      sampleKey,
      previousSampleKey: clip.sample,
      meta: result.meta,
      clip: updated.clip,
    };
  }

  /**
   * Synthesizes a new audio clip (tone, noise, dtmf, silence) and adds it to a track.
   *
   * @param {{
   *   trackId?: string | null,
   *   generator?: string,
   *   params?: Record<string, any>,
   *   time?: number,
   *   name?: string | null,
   * }} [options={}] - Generator parameters
   * @returns {Promise<Record<string, any>>} Generated clip details
   */
  async generateAudioClip({
    trackId = null,
    generator = "tone",
    params = {},
    time = 0,
    name = null,
  } = {}) {
    const p = this.project.get();
    /** @type {EngineTrack | undefined} */
    let targetTrack = trackId
      ? p.tracks.find((t) => t.id === trackId)
      : p.tracks.find(
          (t) => t.id === this.selectedTrackId.get() && t.kind === "audio",
        ) || p.tracks.find((t) => t.kind === "audio");

    if (!targetTrack) {
      const addRes = await this.sendCommand("add_track", {
        kind: "audio",
        name: "Generated Audio",
      });
      targetTrack = this.project
        .get()
        .tracks.find((t) => t.id === addRes.trackId);
      if (!targetTrack) {
        throw new Error("Failed to create audio track for generated clip");
      }
    }

    const sr = this.ctx?.sampleRate || 44100;
    const genType = String(generator || "tone").toLowerCase();
    let gen;
    if (genType === "noise") {
      gen = generateNoiseAudio({ ...params, sampleRate: sr });
    } else if (genType === "dtmf") {
      gen = generateDtmfAudio({ ...params, sampleRate: sr });
    } else if (genType === "silence") {
      gen = generateSilenceAudio({ ...params, sampleRate: sr });
    } else {
      gen = generateToneAudio({ ...params, sampleRate: sr });
    }

    const sampleKey = `gen_${genType}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const buf = this._channelsToAudioBuffer(gen.channels, gen.sampleRate);
    this._sampleCache.set(sampleKey, buf);

    const bpm = this.project.get().bpm || 120;
    const durationBeats = Math.max(
      0.25,
      Number(((gen.durationSec * bpm) / 60).toFixed(3)),
    );
    const clipName =
      name || `${genType.charAt(0).toUpperCase() + genType.slice(1)} Clip`;

    const res = await this.sendCommand("add_audio_clip", {
      trackId: targetTrack.id,
      clip: {
        name: clipName,
        sample: sampleKey,
        time: Number(time || 0),
        duration: durationBeats,
        offset: 0,
        gain: 1.0,
      },
    });

    return {
      ok: true,
      trackId: targetTrack.id,
      clipId: res.clipId,
      clip: res.clip,
      sampleKey,
      durationSec: gen.durationSec,
      sampleRate: gen.sampleRate,
    };
  }

  /**
   * Analyzes an audio clip (stats, spectrum, clipping, silence_finder, beat_finder, spectrogram).
   *
   * @param {{
   *   trackId?: string,
   *   clipId?: string,
   *   analysis?: string,
   *   params?: Record<string, any>,
   *   startSec?: number | null,
   *   endSec?: number | null,
   * }} [options={}] - Analysis parameters
   * @returns {Promise<Record<string, any>>} Analysis metrics and optional created labels count
   */
  async analyzeAudioClip({
    trackId = "",
    clipId = "",
    analysis = "stats",
    params = {},
    startSec = null,
    endSec = null,
  } = {}) {
    const p = this.project.get();
    const track = p.tracks.find((t) => t.id === trackId);
    if (!track) throw new Error(`Track not found: ${trackId}`);
    const clip = (track.audioClips || []).find((c) => c.id === clipId);
    if (!clip) throw new Error(`Audio clip not found: ${clipId}`);

    const sourceBuf = this._sampleCache.get(
      /** @type {string} */ (clip.sample),
    );
    if (!sourceBuf) {
      throw new Error(
        `Sample buffer not found for clip ${clipId}: ${clip.sample}`,
      );
    }

    const sr = sourceBuf.sampleRate || this.ctx?.sampleRate || 44100;
    const numCh = sourceBuf.numberOfChannels || 1;
    let channels = Array.from(
      { length: numCh },
      (_, i) => new Float32Array(sourceBuf.getChannelData(i)),
    );
    const totalLen = channels[0]?.length || 0;
    if (
      totalLen > 0 &&
      ((startSec !== null && startSec !== undefined) ||
        (endSec !== null && endSec !== undefined))
    ) {
      const sFrame = Math.max(
        0,
        Math.min(totalLen, Math.round((Number(startSec) || 0) * sr)),
      );
      const eFrame =
        endSec !== null && endSec !== undefined
          ? Math.max(
              sFrame,
              Math.min(totalLen, Math.round(Number(endSec) * sr)),
            )
          : totalLen;
      channels = channels.map((ch) => ch.slice(sFrame, eFrame));
    }

    const kind = String(analysis || "stats").toLowerCase();
    const bpm = p.bpm || 120;
    /** @param {number} s */
    const secToBeat = (s) => (s * bpm) / 60;
    const baseSec =
      startSec !== null && startSec !== undefined ? Number(startSec) || 0 : 0;
    const createLabels = Boolean(params?.createLabels);

    /**
     * @param {Record<string, any>[]} items
     * @returns {Promise<number>}
     */
    const emitLabelsFromAnalysis = async (items) => {
      if (!createLabels || !Array.isArray(items) || items.length === 0)
        return 0;
      let created = 0;
      for (const item of items) {
        await this.sendCommand("add_label", item);
        created++;
      }
      return created;
    };

    if (kind === "spectrum") {
      const spec = computePowerSpectrum(channels[0], {
        ...params,
        sampleRate: sr,
      });
      return {
        ok: true,
        analysis: "spectrum",
        peakFreq: spec.peakFreq,
        peakDb: spec.peakDb,
        peakNote: spec.peakNote,
        fftSize: spec.fftSize,
        sampleRate: spec.sampleRate,
        windowType: spec.windowType,
        binCount: spec.frequencies.length,
      };
    }
    if (kind === "clipping") {
      const regions = findClippingRegions(channels, {
        ...params,
        sampleRate: sr,
      });
      const labelsCreated = await emitLabelsFromAnalysis(
        regions.map((r, i) => ({
          title: `Clip #${i + 1}`,
          startBeat: Math.max(
            0,
            Number(clip.time || 0) +
              secToBeat(baseSec + r.startSec - Number(clip.offset || 0)),
          ),
          endBeat: Math.max(
            0,
            Number(clip.time || 0) +
              secToBeat(baseSec + r.endSec - Number(clip.offset || 0)),
          ),
          color: "#ef4444",
        })),
      );
      return {
        ok: true,
        analysis: "clipping",
        clippingCount: regions.length,
        regions,
        labelsCreated,
      };
    }
    if (kind === "silence_finder") {
      const regions = findSilenceRegions(channels, {
        ...params,
        sampleRate: sr,
      });
      const labelsCreated = await emitLabelsFromAnalysis(
        regions.map((r, i) => ({
          title: `Silence #${i + 1}`,
          startBeat: Math.max(
            0,
            Number(clip.time || 0) +
              secToBeat(baseSec + r.startSec - Number(clip.offset || 0)),
          ),
          endBeat: Math.max(
            0,
            Number(clip.time || 0) +
              secToBeat(baseSec + r.endSec - Number(clip.offset || 0)),
          ),
          color: "#94a3b8",
        })),
      );
      return {
        ok: true,
        analysis: "silence_finder",
        silenceCount: regions.length,
        regions,
        labelsCreated,
      };
    }
    if (kind === "beat_finder") {
      const beats = findBeatOnsets(channels, {
        ...params,
        sampleRate: sr,
      });
      const labelsCreated = await emitLabelsFromAnalysis(
        (beats.onsets || []).map((tSec, i) => {
          const b = Math.max(
            0,
            Number(clip.time || 0) +
              secToBeat(baseSec + tSec - Number(clip.offset || 0)),
          );
          return {
            title: `Beat #${i + 1}`,
            startBeat: b,
            endBeat: b,
            color: "#38bdf8",
          };
        }),
      );
      return {
        ok: true,
        analysis: "beat_finder",
        ...beats,
        labelsCreated,
      };
    }
    if (kind === "spectrogram") {
      const sg = computeSpectrogram(channels[0], {
        ...params,
        sampleRate: sr,
      });
      return {
        ok: true,
        analysis: "spectrogram",
        columns: sg.columns,
        rows: sg.rows,
        minFreq: sg.minFreq,
        maxFreq: sg.maxFreq,
        scale: sg.scale,
        fftSize: sg.fftSize,
      };
    }

    // Default: "stats"
    let peak = 0;
    let sumSq = 0;
    let sum = 0;
    let count = 0;
    for (const ch of channels) {
      for (let i = 0; i < ch.length; i++) {
        const v = ch[i];
        const a = Math.abs(v);
        if (a > peak) peak = a;
        sumSq += v * v;
        sum += v;
        count++;
      }
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    const lufs = measureLufs(channels, sr);
    return {
      ok: true,
      analysis: "stats",
      sampleRate: sr,
      channels: numCh,
      frames: channels[0]?.length || 0,
      durationSec: (channels[0]?.length || 0) / sr,
      peak,
      peakDb: peak > 1e-9 ? 20 * Math.log10(peak) : -Infinity,
      rms,
      rmsDb: rms > 1e-9 ? 20 * Math.log10(rms) : -Infinity,
      lufs,
      dcOffset: count > 0 ? sum / count : 0,
    };
  }

  /**
   * Splits an audio clip into non-silent segments based on silence detection thresholds.
   *
   * @param {{
   *   trackId?: string,
   *   clipId?: string,
   *   thresholdDb?: number,
   *   minDurationSec?: number,
   *   paddingSec?: number,
   * }} [options={}] - Silence splitting options
   * @returns {Promise<Record<string, any>>} Split command result or unchanged clip
   */
  async splitClipAtSilences({
    trackId = "",
    clipId = "",
    thresholdDb = -40,
    minDurationSec = 0.25,
    paddingSec = 0.01,
  } = {}) {
    const p = this.project.get();
    const track = p.tracks.find((t) => t.id === trackId);
    if (!track) throw new Error(`Track not found: ${trackId}`);
    const clip = (track.audioClips || []).find((c) => c.id === clipId);
    if (!clip) throw new Error(`Audio clip not found: ${clipId}`);

    const sourceBuf = this._sampleCache.get(
      /** @type {string} */ (clip.sample),
    );
    if (!sourceBuf) {
      throw new Error(
        `Sample buffer not found for clip ${clipId}: ${clip.sample}`,
      );
    }

    const sr = sourceBuf.sampleRate || this.ctx?.sampleRate || 44100;
    const numCh = sourceBuf.numberOfChannels || 1;
    const totalLen = sourceBuf.length || 0;
    const bpm = p.bpm || 120;
    const secPerBeat = 60 / bpm;
    const offsetSec = Math.max(0, Number(clip.offset || 0));
    const clipDurSec = Math.max(0.01, Number(clip.duration || 4) * secPerBeat);

    const sFrame = Math.max(0, Math.min(totalLen, Math.round(offsetSec * sr)));
    const eFrame = Math.max(
      sFrame,
      Math.min(totalLen, Math.round((offsetSec + clipDurSec) * sr)),
    );
    const activeChannels = Array.from({ length: numCh }, (_, i) =>
      sourceBuf.getChannelData(i).subarray(sFrame, eFrame),
    );
    const activeDurSec = (eFrame - sFrame) / sr;

    const silences = findSilenceRegions(activeChannels, {
      thresholdDb,
      minDurationSec,
      sampleRate: sr,
    });
    if (silences.length === 0) {
      return {
        ok: true,
        trackId,
        clipId,
        segments: [clip],
        unchanged: true,
      };
    }

    /** @type {Array<[number, number]>} */
    const spans = [];
    let cursor = 0;
    const pad = Math.max(0, Number(paddingSec) || 0);
    for (const sil of silences) {
      const keepEnd = Math.min(activeDurSec, sil.startSec + pad);
      if (keepEnd - cursor > 1e-4) {
        spans.push([cursor, keepEnd]);
      }
      cursor = Math.max(cursor, sil.endSec - pad);
    }
    if (activeDurSec - cursor > 1e-4) {
      spans.push([cursor, activeDurSec]);
    }

    /** @type {EngineAudioClip[]} */
    const segments = [];
    spans.forEach(([startRelSec, endRelSec], idx) => {
      const durBeats = (endRelSec - startRelSec) / secPerBeat;
      if (durBeats < 0.0625) return;
      const seg = structuredClone(clip);
      seg.id =
        idx === 0 && segments.length === 0
          ? clip.id
          : `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}_${idx}`;
      seg.time = Number(
        (Number(clip.time || 0) + startRelSec / secPerBeat).toFixed(6),
      );
      seg.duration = Number(durBeats.toFixed(6));
      seg.offset = Number((offsetSec + startRelSec).toFixed(6));
      const segDurSec = seg.duration * secPerBeat;
      if (segments.length > 0) seg.fadeIn = 0;
      if (seg.fadeIn !== undefined)
        seg.fadeIn = Math.min(seg.fadeIn, segDurSec);
      seg.fadeOut = 0;
      segments.push(seg);
    });

    if (segments.length === 0) {
      return {
        ok: true,
        trackId,
        clipId,
        segments: [clip],
        unchanged: true,
      };
    }

    if (
      segments.length > 0 &&
      Math.abs(clip.fadeOut || 0) > 0 &&
      Math.abs(spans[spans.length - 1][1] - activeDurSec) < 0.05
    ) {
      const last = segments[segments.length - 1];
      last.fadeOut = Math.min(clip.fadeOut ?? 0, last.duration * secPerBeat);
    }

    return await this.sendCommand("replace_audio_clip_segments", {
      trackId,
      clipId,
      segments,
    });
  }

  /**
   * Starts MIDI or audio recording on the target, armed, selected, or newly created track.
   *
   * @param {string | null} [trackId=null] - Optional target track ID
   * @param {{ stream?: MediaStream | null, mode?: string, startBeat?: number | null, input?: "microphone" | "vm" }} [options={}] - Recording options
   * @returns {Promise<Record<string, any>>} Recording start metadata
   */
  async startRecording(
    trackId = null,
    {
      stream = null,
      mode = "auto",
      startBeat = null,
      input = "microphone",
    } = {},
  ) {
    if (this._recording) throw new Error("Already recording");
    const audioInputNode = input === "vm" ? this.getAudioInputNode("vm") : null;
    if (input === "vm" && !audioInputNode) {
      throw new Error(
        "WebVM audio input is unavailable. Start a WebVM with sound enabled or select Microphone.",
      );
    }
    const p = this.project.get();
    /** @type {EngineTrack | undefined | null} */
    let targetTrack = null;

    if (trackId) {
      targetTrack = p.tracks.find((t) => t.id === trackId);
    } else {
      // 1. Prefer currently selected track (audio or MIDI/synth/drums)
      const selId = this.selectedTrackId.get();
      if (selId) {
        targetTrack = p.tracks.find((t) => t.id === selId);
      }
      // 2. Otherwise check for an armed track
      if (!targetTrack) {
        targetTrack = p.tracks.find((t) => t.recordArm);
      }
      // 3. Otherwise find first audio track
      if (!targetTrack) {
        targetTrack = p.tracks.find((t) => t.kind === "audio");
      }
    }

    // If mode is 'new_track' or if no track exists, create a new audio track
    if (mode === "new_track" || !targetTrack) {
      const audioTracks = p.tracks.filter((t) => t.kind === "audio");
      const baseName = targetTrack
        ? targetTrack.name.replace(/ \(Take \d+\)$/, "")
        : "Audio";
      const trackName = `${baseName} (Take ${audioTracks.length + 1})`;
      const addRes = await this.sendCommand("add_track", {
        kind: "audio",
        name: trackName,
      });
      targetTrack = this.project
        .get()
        .tracks.find((t) => t.id === addRes.trackId);
    }

    if (!targetTrack) {
      throw new Error("Failed to resolve recording track");
    }

    this.selectTrack(targetTrack.id);

    if (targetTrack.kind !== "audio") {
      // MIDI recording path for synth / drums / midi tracks
      await this.sendCommand("set_track_record_arm", {
        trackId: targetTrack.id,
        armed: true,
      });
      const effectiveStartBeat =
        startBeat ??
        Math.floor((this.state.get().positionPpqn || 0) / PPQN.Quarter);
      this._recording = true;
      this._recordingKind = "midi";
      this._recordingTrackId = targetTrack.id;
      this._recordingStartBeat = effectiveStartBeat;
      this._midiRecordingEvents = [];

      if (!this.state.get().playing) {
        await this.play();
      }
      this._updateState({ recording: true });
      return {
        ok: true,
        trackId: targetTrack.id,
        kind: "midi",
        startBeat: effectiveStartBeat,
      };
    }

    // Disarm other audio tracks to keep single-track arm clarity
    for (const t of this.project.get().tracks) {
      if (t.kind === "audio" && t.recordArm && t.id !== targetTrack.id) {
        await this.sendCommand("set_track_record_arm", {
          trackId: t.id,
          armed: false,
        });
      }
    }

    await this.sendCommand("set_track_record_arm", {
      trackId: targetTrack.id,
      armed: true,
    });

    /** @type {number} */
    let effectiveStartBeat;
    if (startBeat === null || startBeat === undefined) {
      if (
        mode === "append" &&
        Array.isArray(targetTrack.audioClips) &&
        targetTrack.audioClips.length > 0
      ) {
        effectiveStartBeat = Math.max(
          0,
          ...targetTrack.audioClips.map(
            (c) => (c.time || 0) + (c.duration || 4),
          ),
        );
      } else {
        effectiveStartBeat = Math.floor(
          (this.state.get().positionPpqn || 0) / PPQN.Quarter,
        );
      }
    } else {
      effectiveStartBeat = startBeat;
    }

    if (effectiveStartBeat > 0) {
      const targetPpqn = effectiveStartBeat * PPQN.Quarter;
      const bar = Math.floor(targetPpqn / PPQN.Bar) + 1;
      const beat = Math.floor((targetPpqn % PPQN.Bar) / PPQN.Quarter) + 1;
      const step = Math.floor(targetPpqn / PPQN.SemiQuaver);
      this._updateState({
        positionPpqn: targetPpqn,
        bar,
        beat,
        step,
      });
      this._lastSchedulePpqn = targetPpqn;
      this._anchorPpqn = targetPpqn;
      this._anchorAudioTime = this.ctx
        ? this.ctx.currentTime
        : Date.now() / 1000;
      this._scheduledUntilUnwrapped = null;
    }

    this._recorder = new AudioRecorder({
      audioContext: this.ctx,
      audioInputNode,
    });
    await this._recorder.start(stream);
    this._recording = true;
    this._recordingKind = "audio";
    this._recordingTrackId = targetTrack.id;
    this._recordingStartBeat = effectiveStartBeat;

    if (!this.state.get().playing) {
      await this.play();
    }

    this._updateState({ recording: true });
    return { ok: true, trackId: targetTrack.id, startBeat: effectiveStartBeat };
  }

  /**
   * Stops active MIDI or audio recording and commits captured notes or WAV clip to the track.
   *
   * @returns {Promise<Record<string, any>>} Recording stop result
   */
  async stopRecording() {
    if (!this._recording) {
      return { ok: false, message: "Not recording" };
    }

    const recKind = this._recordingKind;
    const trackId = this._recordingTrackId;
    const startBeat = this._recordingStartBeat || 0;

    if (recKind === "midi") {
      this._recording = false;
      this._recordingKind = null;
      this._updateState({ recording: false });
      const commitPpqn = this.state.get().positionPpqn || 0;
      if (this.state.get().playing) {
        await this.stop();
      }
      const p = this.project.get();
      const events = this._midiRecordingEvents.slice();
      this._midiRecordingEvents = [];
      const notes = resolveCapturedMidiNotes(events, {
        bpm: p.bpm || 120,
        mode: "playing",
        commitPpqn,
      });
      /** @type {Record<string, any>} */
      let commitRes = { addedCount: 0, notes: [] };
      if (trackId && notes.length > 0) {
        commitRes = await this.sendCommand("commit_captured_midi", {
          trackId,
          notes,
        });
      }
      return {
        ok: true,
        trackId,
        kind: "midi",
        ...commitRes,
      };
    }

    if (!this._recorder) {
      return { ok: false, message: "Not recording" };
    }

    this._recording = false;
    this._recordingKind = null;
    const recResult = await this._recorder.stop();
    this._recorder = null;
    this._updateState({ recording: false });

    if (this.state.get().playing) {
      await this.stop();
    }

    /** @type {Record<string, any> | null} */
    let clipResult = null;
    if (trackId && recResult.buffer && recResult.buffer.byteLength > 44) {
      const p = this.project.get();
      const trk = p.tracks.find((t) => t.id === trackId);
      const existingClips = trk?.audioClips || [];
      const takeName = `Take ${existingClips.length + 1}`;

      clipResult = await this.importAudioFile(trackId, recResult.buffer, {
        name: takeName,
        time: startBeat,
      });
      return {
        ok: true,
        trackId,
        clipResult,
        recResult,
      };
    }

    return {
      ok: false,
      trackId,
      message: "Recording was too short to capture audio (< 100ms).",
      recResult,
    };
  }
}
