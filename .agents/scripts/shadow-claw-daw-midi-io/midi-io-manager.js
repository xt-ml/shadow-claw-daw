/** @import { Signal } from "shadow-claw/signals" */
/** @import { DawEngineLike, DawTrack } from "../types.js" */
/** @import { ParsedMidiMessage } from "../shadow-claw-daw-midi/parse-midi-message.js" */
import { SoftwareMidiInput } from "./software-midi-input.js";
import { State } from "shadow-claw/signals";
import { clamp } from "./clamp.js";
import { encodeMidiMessage } from "../shadow-claw-daw-midi/encode-midi-message.js";
import { parseMidiMessage } from "../shadow-claw-daw-midi/parse-midi-message.js";
import { resolveMidiMappingDefaults } from "../shadow-claw-daw/resolve-midi-mapping-defaults.js";

/**
 * @typedef {object} MidiIoManagerOptions
 * @property {Pick<Navigator, "requestMIDIAccess"> | null} [navigatorObj] - Custom navigator implementation for testing
 * @property {number} [crossPortDedupWindowMs=80] - Cross-port duplicate MIDI event suppression window in milliseconds
 */

/**
 * @typedef {object} MidiPortInfo
 * @property {string} id
 * @property {string} name
 * @property {string} manufacturer
 * @property {"input" | "output" | string} type
 * @property {string} state
 * @property {string} connection
 * @property {boolean} enabled
 */

/**
 * @typedef {object} MidiMappingLike
 * @property {string} [id]
 * @property {number} [cc]
 * @property {number | string | null} [channel]
 * @property {string | null} [deviceId]
 * @property {string} [targetType]
 * @property {string} [trackId]
 * @property {string} [param]
 * @property {string} [mode]
 * @property {number} [min]
 * @property {number} [max]
 * @property {string} [scaling]
 * @property {boolean} [softTakeover]
 * @property {boolean} [replaceTarget]
 */

/**
 * @typedef {object} MidiLastMessageInfo
 * @property {string} portId
 * @property {string} portName
 * @property {string} type
 * @property {number} channel
 * @property {number | null} controller
 * @property {number | null} pitch
 * @property {number | undefined} value
 * @property {number} timestamp
 */

/**
 * @typedef {object} MidiIoManagerState
 * @property {boolean} supported
 * @property {string} status
 * @property {boolean} sysexEnabled
 * @property {MidiPortInfo[]} inputs
 * @property {MidiPortInfo[]} outputs
 * @property {{ active: boolean, target: MidiMappingLike | null }} learning
 * @property {number} lastActivityAt
 * @property {number | null} lastNote
 * @property {MidiLastMessageInfo | null} lastMessage
 * @property {string[]} disabledInputIds
 * @property {boolean} softTakeover
 */

/**
 * @typedef {object} SoftTakeoverEntry
 * @property {boolean} engaged
 * @property {number | null} lastScaled
 */

/**
 * @typedef {DawTrack & {
 *   midiInput?: { deviceId?: string | null, channel?: number | string | null, enabled?: boolean },
 *   midiOutput?: { enabled?: boolean, deviceId?: string | null, channel?: number | string | null },
 * }} MidiRoutedTrack
 */

/**
 * Manages Web MIDI hardware inputs/outputs, MIDI Learn mappings, soft takeover,
 * cross-port deduplication, and software QWERTY MIDI input for a DAW engine.
 */
export class MidiIoManager {
  /**
   * Creates a MidiIoManager instance.
   *
   * @param {DawEngineLike | null | undefined} engine - Target DAW engine
   * @param {MidiIoManagerOptions} [options={}] - Manager configuration options
   */
  constructor(engine, options = {}) {
    /** @type {DawEngineLike | null | undefined} */
    this.engine = engine;
    /** @type {Pick<Navigator, "requestMIDIAccess"> | null} */
    this._navigator =
      options.navigatorObj !== undefined
        ? options.navigatorObj
        : typeof navigator !== "undefined"
          ? navigator
          : null;
    /** @type {MIDIAccess | null} */
    this._access = null;
    /** @type {Map<string, Set<string>>} */
    this._heldByDevice = new Map();
    /** @type {MidiMappingLike | null} */
    this._learningTarget = null;
    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this._commitTimers = new Map();
    /** @type {Map<string, { portId: string | undefined, timeMs: number }>} */
    this._recentPortMessages = new Map();
    /** @type {number} */
    this._crossPortDedupWindowMs = options.crossPortDedupWindowMs ?? 80;
    /** @type {Set<string>} */
    this._disabledInputIds = new Set();
    /** @type {Map<string, SoftTakeoverEntry>} */
    this._softTakeoverState = new Map();
    /** @type {SoftwareMidiInput} */
    this.software = new SoftwareMidiInput(engine);

    const hasWebMidi = Boolean(
      this._navigator &&
      typeof this._navigator.requestMIDIAccess === "function",
    );
    /** @type {Signal.State<MidiIoManagerState>} */
    this.state = new State({
      supported: hasWebMidi,
      status: hasWebMidi ? "idle" : "unsupported",
      sysexEnabled: false,
      inputs: [],
      outputs: [],
      learning: { active: false, target: null },
      lastActivityAt: 0,
      lastNote: null,
      lastMessage: null,
      disabledInputIds: [],
      softTakeover: false,
    });
  }

  /**
   * Merges a partial patch into the reactive MIDI I/O state signal.
   *
   * @param {Partial<MidiIoManagerState>} patch
   * @returns {void}
   */
  _updateState(patch) {
    this.state.set({
      ...this.state.get(),
      ...patch,
    });
  }

  /**
   * Requests Web MIDI API access and binds port state synchronization.
   *
   * @param {{ sysex?: boolean }} [options={}] - MIDI access options
   * @returns {Promise<"ready" | "unsupported" | "denied">} Initialization status
   */
  async init({ sysex = false } = {}) {
    if (
      !this._navigator ||
      typeof this._navigator.requestMIDIAccess !== "function"
    ) {
      this._updateState({ supported: false, status: "unsupported" });
      return "unsupported";
    }

    try {
      const access = await this._navigator.requestMIDIAccess({ sysex });
      this._access = access;
      access.onstatechange = () => this._syncPorts();
      this._syncPorts();
      this._updateState({
        supported: true,
        status: "ready",
        sysexEnabled: Boolean(access.sysexEnabled),
      });
      return "ready";
    } catch (_) {
      this._updateState({ supported: false, status: "denied" });
      return "denied";
    }
  }

  /**
   * Serializes a Web MIDI port descriptor for UI state.
   *
   * @param {MIDIPort} port
   * @returns {MidiPortInfo}
   */
  _serializePort(port) {
    return {
      id: port.id,
      name: port.name || "Unknown MIDI Device",
      manufacturer: port.manufacturer || "",
      type: port.type,
      state: port.state || "connected",
      connection: port.connection || "closed",
      enabled:
        port.type === "input" ? !this._disabledInputIds.has(port.id) : true,
    };
  }

  /**
   * Enables or disables a hardware MIDI input port by ID.
   *
   * @param {string} portId - MIDI input port ID
   * @param {boolean} enabled - Whether input from this port should be processed
   * @returns {void}
   */
  setInputPortEnabled(portId, enabled) {
    if (!portId) return;
    if (enabled) {
      this._disabledInputIds.delete(portId);
    } else {
      this._disabledInputIds.add(portId);
      this._releaseHeldForDevice(portId);
    }
    const cur = this.state.get();
    const inputs = (cur.inputs || []).map((p) =>
      p.id === portId ? { ...p, enabled: Boolean(enabled) } : p,
    );
    this._updateState({
      inputs,
      disabledInputIds: [...this._disabledInputIds],
    });
  }

  /**
   * Enables or disables global soft takeover for mapped CC parameters.
   *
   * @param {boolean} enabled - Whether soft takeover is enabled
   * @returns {void}
   */
  setSoftTakeover(enabled) {
    this._softTakeoverState.clear();
    this._updateState({ softTakeover: Boolean(enabled) });
  }

  /**
   * Releases all held notes associated with a specific input device ID.
   *
   * @param {string} deviceId
   * @returns {void}
   */
  _releaseHeldForDevice(deviceId) {
    const held = this._heldByDevice.get(deviceId);
    if (!held) return;
    for (const key of held) {
      const sep = key.lastIndexOf(":");
      const trackId = key.slice(0, sep);
      const pitch = Number(key.slice(sep + 1));
      this.engine?.liveNoteOff?.(trackId, pitch, { fromMidi: false });
    }
    this._heldByDevice.delete(deviceId);
  }

  /**
   * Synchronizes connected MIDI inputs and outputs from Web MIDI access.
   *
   * @returns {void}
   */
  _syncPorts() {
    if (!this._access) return;
    /** @type {MidiPortInfo[]} */
    const inputs = [];
    /** @type {Set<string>} */
    const activeInputIds = new Set();

    for (const port of this._access.inputs.values()) {
      if (port.state === "disconnected") continue;
      activeInputIds.add(port.id);
      inputs.push(this._serializePort(port));
      port.onmidimessage = (ev) => this._handleMidiMessage(port, ev);
    }

    // Release any held notes from inputs that disconnected
    for (const deviceId of [...this._heldByDevice.keys()]) {
      if (!activeInputIds.has(deviceId)) {
        this._releaseHeldForDevice(deviceId);
      }
    }

    /** @type {MidiPortInfo[]} */
    const outputs = [];
    for (const port of this._access.outputs.values()) {
      if (port.state === "disconnected") continue;
      outputs.push(this._serializePort(port));
    }

    this._updateState({ inputs, outputs });
  }

  /**
   * Resolves tracks matching a MIDI device ID and 0-based channel.
   *
   * @param {string} deviceId
   * @param {number} channel
   * @returns {MidiRoutedTrack[]}
   */
  _resolveTargetTracks(deviceId, channel) {
    const p = this.engine?.project?.get?.();
    if (!p || !Array.isArray(p.tracks)) return [];
    const selectedId = this.engine?.selectedTrackId?.get?.();

    /** @type {MidiRoutedTrack[]} */
    const matched = [];
    for (const rawTrack of p.tracks) {
      const track = /** @type {MidiRoutedTrack} */ (rawTrack);
      const routing = track.midiInput || {
        deviceId: null,
        channel: "omni",
        enabled: true,
      };
      if (routing.enabled === false) continue;

      const deviceMatches = routing.deviceId
        ? routing.deviceId === deviceId
        : track.id === selectedId || Boolean(track.recordArm);
      if (!deviceMatches) continue;

      const ch = routing.channel;
      const channelMatches =
        ch === undefined ||
        ch === null ||
        ch === "omni" ||
        Number(ch) === channel + 1 ||
        Number(ch) === channel;
      if (!channelMatches) continue;

      matched.push(track);
    }
    return matched;
  }

  /**
   * Debounces a parameter commit callback by key.
   *
   * @param {string} key
   * @param {() => void} commitFn
   * @returns {void}
   */
  _scheduleCommit(key, commitFn) {
    const existingTimer = this._commitTimers.get(key);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      this._commitTimers.delete(key);
      commitFn?.();
    }, 150);
    if (typeof (/** @type {any} */ (timer)?.unref) === "function") {
      /** @type {any} */ (timer).unref();
    }
    this._commitTimers.set(key, timer);
  }

  /**
   * Checks whether a CC change passes soft-takeover pickup thresholds.
   *
   * @param {string} key
   * @param {number} scaled
   * @param {number} currentValue
   * @param {number} min
   * @param {number} max
   * @param {MidiMappingLike | null | undefined} mapping
   * @returns {boolean}
   */
  _checkSoftTakeover(key, scaled, currentValue, min, max, mapping) {
    const enabled = Boolean(
      mapping?.softTakeover ?? this.state.get().softTakeover,
    );
    if (!enabled) return true;

    const span = Math.max(1e-6, Math.abs(max - min));
    const threshold = span * 0.03;
    let entry = this._softTakeoverState.get(key);
    if (!entry) {
      entry = { engaged: false, lastScaled: null };
      this._softTakeoverState.set(key, entry);
    }

    if (Math.abs(scaled - currentValue) <= threshold) {
      entry.engaged = true;
      entry.lastScaled = scaled;
      return true;
    }

    if (entry.engaged) {
      if (
        entry.lastScaled !== null &&
        Math.abs(currentValue - entry.lastScaled) > threshold * 3
      ) {
        entry.engaged = false;
      } else {
        entry.lastScaled = scaled;
        return true;
      }
    }

    if (
      entry.lastScaled !== null &&
      ((entry.lastScaled <= currentValue && scaled >= currentValue) ||
        (entry.lastScaled >= currentValue && scaled <= currentValue))
    ) {
      entry.engaged = true;
      entry.lastScaled = scaled;
      return true;
    }

    entry.lastScaled = scaled;
    return false;
  }

  /**
   * Applies a mapped MIDI CC value to transport, master, or track parameters.
   *
   * @param {MidiMappingLike} mapping
   * @param {number} value
   * @returns {void}
   */
  _applyMappedCc(mapping, value) {
    const project = this.engine?.project?.get?.();
    const resolved = resolveMidiMappingDefaults(mapping, project);
    const norm = clamp(value / 127, 0, 1);
    const min = Number(resolved.min ?? 0);
    const max = Number(resolved.max ?? 1);
    /** @type {number} */
    let scaled;
    if (resolved.scaling === "exponential" && min > 0 && max > 0) {
      scaled = min * Math.pow(max / min, norm);
    } else {
      scaled = min + (max - min) * norm;
    }

    const paramName = resolved.param;
    const mode = resolved.mode || "continuous";
    let targetTrackId = resolved.trackId;
    if (targetTrackId === "selected") {
      targetTrackId = this.engine?.selectedTrackId?.get?.() ?? undefined;
    }

    // 1. Transport targets
    if (targetTrackId === "transport") {
      const pressed = value >= 64;
      if (paramName === "play") {
        if (mode === "trigger" && !pressed) return;
        this.engine?.play?.();
        return;
      }
      if (paramName === "stop") {
        if (mode === "trigger" && !pressed) return;
        this.engine?.stop?.();
        return;
      }
      if (paramName === "pause") {
        if (mode === "trigger" && !pressed) return;
        this.engine?.pause?.();
        return;
      }
      if (paramName === "panic") {
        if (mode === "trigger" && !pressed) return;
        this.engine?.panic?.();
        return;
      }
      if (paramName === "toggle_play") {
        if (mode === "toggle") {
          if (!pressed) return;
          if (this.engine?.getState?.().playing) this.engine?.pause?.();
          else this.engine?.play?.();
        } else if (mode === "momentary") {
          if (pressed) this.engine?.play?.();
          else this.engine?.pause?.();
        } else if (pressed) {
          this.engine?.play?.();
        }
        return;
      }
      if (paramName === "record") {
        if (mode === "toggle") {
          if (!pressed) return;
          if (this.engine?.getState?.().recording)
            this.engine?.stopRecording?.();
          else this.engine?.startRecording?.();
        } else if (mode === "momentary") {
          if (pressed) this.engine?.startRecording?.();
          else this.engine?.stopRecording?.();
        }
        return;
      }
      if (paramName === "metronome") {
        const cur = Boolean(project?.metronome?.enabled);
        /** @type {boolean} */
        let nextEnabled;
        if (mode === "toggle") {
          if (!pressed) return;
          nextEnabled = !cur;
        } else if (mode === "momentary") {
          nextEnabled = pressed;
        } else {
          nextEnabled = scaled >= (min + max) / 2;
        }
        this.engine?.sendCommand?.("set_metronome", { enabled: nextEnabled });
        return;
      }
      if (paramName === "bpm" || paramName === "swing") {
        const curVal = Number(
          project?.[paramName] ?? (paramName === "bpm" ? 120 : 0),
        );
        if (
          !this._checkSoftTakeover(
            `transport:${paramName}`,
            scaled,
            curVal,
            min,
            max,
            mapping,
          )
        ) {
          return;
        }
        this.engine?.setLiveTransportParam?.({ [paramName]: scaled });
        this._scheduleCommit("__transport__", () =>
          this.engine?.commitLiveTransportParam?.(),
        );
        return;
      }
      return;
    }

    // 2. Master bus targets
    if (targetTrackId === "master") {
      const mParam = paramName || "volume";
      const masterRecord = /** @type {Record<string, any> | undefined} */ (
        project?.master
      );
      const curVal = Number(
        masterRecord?.[mParam] ?? (mParam === "volume" ? 0.8 : 0),
      );
      if (
        !this._checkSoftTakeover(
          `master:${mParam}`,
          scaled,
          curVal,
          min,
          max,
          mapping,
        )
      ) {
        return;
      }
      this.engine?.setLiveMasterParam?.({ [mParam]: scaled });
      this._scheduleCommit("__master__", () =>
        this.engine?.commitLiveMasterParam?.(),
      );
      return;
    }

    // 3. Track targets
    if (!targetTrackId) return;
    const track = project?.tracks?.find?.((t) => t.id === targetTrackId);
    if (!track) return;
    const trackRecord = /** @type {Record<string, any>} */ (track);

    const isTopLevelBool =
      paramName === "mute" || paramName === "solo" || paramName === "recordArm";
    const isTopLevelCont = paramName === "volume" || paramName === "pan";

    /**
     * @param {number | boolean} val
     * @returns {void}
     */
    const applyTrackPatch = (val) => {
      if (isTopLevelBool || isTopLevelCont) {
        this.engine?.setLiveTrackParam?.(targetTrackId, { [paramName]: val });
      } else {
        this.engine?.setLiveTrackParam?.(targetTrackId, {
          params: { [paramName]: val },
        });
      }
    };

    if (mode === "toggle" || mode === "momentary" || mode === "trigger") {
      const pressed = value >= 64;
      if ((mode === "toggle" || mode === "trigger") && !pressed) return;

      const curVal = isTopLevelBool
        ? Boolean(trackRecord[paramName])
        : isTopLevelCont
          ? Number(trackRecord[paramName] ?? 0)
          : track.params?.[paramName];

      /** @type {number | boolean} */
      let nextVal;
      if (isTopLevelBool || typeof curVal === "boolean") {
        if (mode === "toggle") nextVal = !curVal;
        else if (mode === "momentary") nextVal = pressed;
        else nextVal = true;
      } else {
        if (mode === "toggle") {
          const numCur = Number(curVal ?? min);
          nextVal = Math.abs(numCur - max) < Math.abs(numCur - min) ? min : max;
        } else if (mode === "momentary") {
          nextVal = pressed ? max : min;
        } else {
          nextVal = max;
        }
      }

      applyTrackPatch(nextVal);
      this.engine?.commitLiveTrackParam?.(targetTrackId);
      return;
    }

    const curVal = isTopLevelBool
      ? Number(Boolean(trackRecord[paramName]))
      : isTopLevelCont
        ? Number(trackRecord[paramName] ?? (paramName === "volume" ? 0.8 : 0))
        : Number(track.params?.[paramName] ?? min);

    if (
      !this._checkSoftTakeover(
        `${targetTrackId}:${paramName}`,
        scaled,
        curVal,
        min,
        max,
        mapping,
      )
    ) {
      return;
    }

    applyTrackPatch(scaled);
    this._scheduleCommit(targetTrackId, () =>
      this.engine?.commitLiveTrackParam?.(targetTrackId),
    );
  }

  /**
   * Processes an incoming Web MIDI message event from an input port.
   *
   * @param {{ id: string, name?: string | null }} port
   * @param {{ data?: Uint8Array | number[] | null }} ev
   * @returns {void}
   */
  _handleMidiMessage(port, ev) {
    if (port?.id && this._disabledInputIds.has(port.id)) return;
    const raw = ev?.data;
    /** @type {ParsedMidiMessage} */
    const msg = parseMidiMessage(raw);
    if (!msg || msg.type === "ignore") return;

    if (raw && raw.length >= 2 && (raw[0] & 0xf0) < 0xf0) {
      const sig = `${raw[0]}:${raw[1] ?? 0}:${raw[2] ?? 0}`;
      const nowPerf =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      const prev = this._recentPortMessages.get(sig);
      if (
        prev &&
        prev.portId !== port?.id &&
        nowPerf - prev.timeMs < this._crossPortDedupWindowMs
      ) {
        return;
      }
      this._recentPortMessages.set(sig, { portId: port?.id, timeMs: nowPerf });
      if (this._recentPortMessages.size > 128) {
        for (const [k, v] of this._recentPortMessages.entries()) {
          if (nowPerf - v.timeMs >= this._crossPortDedupWindowMs) {
            this._recentPortMessages.delete(k);
          }
        }
      }
    }

    this._updateState({
      lastActivityAt: Date.now(),
      lastMessage: {
        portId: port?.id || "",
        portName: port?.name || port?.id || "MIDI Input",
        type: msg.type,
        channel: msg.channel ?? 0,
        controller: msg.controller ?? null,
        pitch: msg.pitch ?? null,
        value:
          msg.type === "cc"
            ? msg.value
            : msg.type === "pitch-bend"
              ? msg.value
              : Math.round((msg.velocity ?? 0) * 127),
        timestamp: Date.now(),
      },
    });

    if (msg.type === "note-on" || msg.type === "note-off") {
      const channel = msg.channel ?? 0;
      const pitch = msg.pitch ?? 0;
      const velocity = msg.velocity ?? 0.8;
      const targets = this._resolveTargetTracks(port.id, channel);
      let held = this._heldByDevice.get(port.id);
      if (!held) {
        held = new Set();
        this._heldByDevice.set(port.id, held);
      }
      for (const track of targets) {
        const key = `${track.id}:${pitch}`;
        if (msg.type === "note-on") {
          held.add(key);
          this.engine?.liveNoteOn?.(track.id, pitch, velocity, {
            fromMidi: false,
          });
          this._updateState({ lastNote: pitch });
        } else {
          held.delete(key);
          this.engine?.liveNoteOff?.(track.id, pitch, { fromMidi: false });
        }
      }
      return;
    }

    if (msg.type === "cc") {
      const channel = msg.channel ?? 0;
      const controller = msg.controller ?? 0;
      const value = msg.value ?? 0;
      if (this._learningTarget) {
        const target = this._learningTarget;
        this._learningTarget = null;
        this._updateState({ learning: { active: false, target: null } });
        const resolved = resolveMidiMappingDefaults(
          target,
          this.engine?.project?.get?.(),
        );
        this.engine?.sendCommand?.("set_midi_learn_mapping", {
          deviceId: target.deviceId !== undefined ? target.deviceId : port.id,
          channel: target.channel !== undefined ? target.channel : channel,
          cc: controller,
          trackId: resolved.trackId,
          param: resolved.param,
          min: resolved.min,
          max: resolved.max,
          scaling: resolved.scaling,
          mode: resolved.mode,
          replaceTarget: Boolean(target.replaceTarget),
        });
        return;
      }

      const targets = this._resolveTargetTracks(port.id, channel);
      if (controller === 64) {
        for (const track of targets) {
          this.engine?.setSustainPedal?.(track.id, value >= 64);
        }
      } else if (controller === 123 || controller === 120) {
        this.engine?.panic?.();
      }

      const p = this.engine?.project?.get?.();
      /** @type {MidiMappingLike[]} */
      const mappings = p?.midiMappings || [];
      /** @type {Set<string>} */
      const appliedTargets = new Set();
      for (const m of mappings) {
        if (
          m.cc === controller &&
          (m.channel === undefined ||
            m.channel === null ||
            m.channel === "" ||
            m.channel === "omni" ||
            Number(m.channel) === channel) &&
          (!m.deviceId || m.deviceId === port.id)
        ) {
          const targetKey = `${m.trackId || "transport"}:${m.param}:${m.mode || ""}`;
          if (appliedTargets.has(targetKey)) continue;
          appliedTargets.add(targetKey);
          this._applyMappedCc(m, value);
        }
      }
      return;
    }

    if (msg.type === "pitch-bend") {
      const channel = msg.channel ?? 0;
      const value = msg.value ?? 0;
      const targets = this._resolveTargetTracks(port.id, channel);
      for (const track of targets) {
        this.engine?.setPitchBend?.(track.id, value);
      }
    }
  }

  /**
   * Arms MIDI Learn mode to bind the next incoming CC to a target parameter.
   *
   * @param {MidiMappingLike} [target={}] - Target parameter specification
   * @returns {MidiMappingLike} Normalized learn target descriptor
   */
  startMidiLearn(target = {}) {
    const resolved = resolveMidiMappingDefaults(
      target,
      this.engine?.project?.get?.(),
    );
    /** @type {MidiMappingLike} */
    const normalizedTarget = {
      ...target,
      ...resolved,
    };
    this._learningTarget = normalizedTarget;
    this._updateState({ learning: { active: true, target: normalizedTarget } });
    return normalizedTarget;
  }

  /**
   * Cancels active MIDI Learn mode without binding a mapping.
   *
   * @returns {void}
   */
  cancelMidiLearn() {
    this._learningTarget = null;
    this._updateState({ learning: { active: false, target: null } });
  }

  /**
   * Resolves the connected MIDI output port and 0-based channel for a track.
   *
   * @param {string} trackId
   * @returns {{ port: MIDIOutput, channel: number } | null}
   */
  _resolveOutputForTrack(trackId) {
    if (!this._access) return null;
    const p = this.engine?.project?.get?.();
    const track = /** @type {MidiRoutedTrack | undefined} */ (
      p?.tracks?.find((t) => t.id === trackId)
    );
    const outCfg = track?.midiOutput;
    if (!outCfg?.enabled || !outCfg.deviceId) return null;
    const port = this._access.outputs.get(outCfg.deviceId);
    if (!port || port.state === "disconnected") return null;
    const channel = clamp((Number(outCfg.channel) || 1) - 1, 0, 15);
    return { port, channel };
  }

  /**
   * Sends a hardware MIDI Note-On message to a track's configured output port.
   *
   * @param {string} trackId - Source track ID
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {number} [velocity=0.8] - Normalized velocity (0..1)
   * @returns {boolean} True if sent to an active output port
   */
  sendNoteOn(trackId, pitch, velocity = 0.8) {
    const out = this._resolveOutputForTrack(trackId);
    if (!out) return false;
    const bytes = encodeMidiMessage({
      type: "note-on",
      channel: out.channel,
      pitch,
      velocity,
    });
    out.port.send(bytes);
    return true;
  }

  /**
   * Sends a hardware MIDI Note-Off message to a track's configured output port.
   *
   * @param {string} trackId - Source track ID
   * @param {number} pitch - MIDI pitch (0..127)
   * @returns {boolean} True if sent to an active output port
   */
  sendNoteOff(trackId, pitch) {
    const out = this._resolveOutputForTrack(trackId);
    if (!out) return false;
    const bytes = encodeMidiMessage({
      type: "note-off",
      channel: out.channel,
      pitch,
      velocity: 0,
    });
    out.port.send(bytes);
    return true;
  }

  /**
   * Sends an All Notes Off (CC 123) message to a track's configured output port.
   *
   * @param {string} trackId - Source track ID
   * @returns {boolean} True if sent to an active output port
   */
  sendAllNotesOff(trackId) {
    const out = this._resolveOutputForTrack(trackId);
    if (!out) return false;
    const bytes = encodeMidiMessage({
      type: "cc",
      channel: out.channel,
      controller: 123,
      value: 0,
    });
    out.port.send(bytes);
    return true;
  }
}
